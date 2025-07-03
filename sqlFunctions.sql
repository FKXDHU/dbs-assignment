CREATE TABLE review (
    id SERIAL PRIMARY KEY,
    member_id INTEGER REFERENCES member(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES product(id) ON DELETE CASCADE,
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE comment (
    id SERIAL PRIMARY KEY,
    review_id INTEGER REFERENCES review(id) ON DELETE CASCADE,
    member_id INTEGER REFERENCES member(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    parent_id INTEGER REFERENCES comment(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

DROP FUNCTION IF EXISTS get_reviews(INTEGER);
-- get_reveiws
CREATE OR REPLACE FUNCTION get_reviews(p_member_id INTEGER)
RETURNS TABLE (
    id INTEGER,
    "productName" TEXT,
    rating INTEGER,
    "reviewText" TEXT,
    "lastUpdatedDate" TIMESTAMP
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        r.id,
        p.name::TEXT AS "productName", 
        r.rating,
        r.content AS "reviewText",
        r.updated_at AS "lastUpdatedDate"
    FROM review r
    JOIN product p ON r.product_id = p.id
    WHERE r.member_id = p_member_id
    ORDER BY r.updated_at DESC;
END;
$$ LANGUAGE plpgsql;


DROP FUNCTION IF EXISTS delete_review(INTEGER, INTEGER);
-- delete_review
CREATE OR REPLACE FUNCTION delete_review(p_review_id INTEGER, p_member_id INTEGER)
RETURNS VOID AS $$
BEGIN
    DELETE FROM review
    WHERE id = p_review_id
      AND member_id = p_member_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review not found or you do not have permission to delete it';
    END IF;
END;
$$ LANGUAGE plpgsql;

-- check if commentor is the reveiw creator
CREATE OR REPLACE FUNCTION is_review_creator(p_review_id INTEGER, p_member_id INTEGER)
RETURNS BOOLEAN AS $$
DECLARE
    creator_id INTEGER;
BEGIN
    SELECT member_id INTO creator_id FROM review WHERE id = p_review_id;
    RETURN creator_id = p_member_id;
END;
$$ LANGUAGE plpgsql;

-- delete_comment
CREATE OR REPLACE FUNCTION delete_comment(p_comment_id INTEGER, p_member_id INTEGER)
RETURNS BOOLEAN AS $$
DECLARE
    comment_creator_id INTEGER;
BEGIN
    SELECT member_id INTO comment_creator_id FROM comment WHERE id = p_comment_id;

    IF comment_creator_id IS NULL THEN
        RAISE EXCEPTION 'Comment with ID % not found.', p_comment_id;
    END IF;

    IF comment_creator_id = p_member_id THEN
        DELETE FROM comment WHERE id = p_comment_id;
        RETURN TRUE;
    ELSE
        RAISE EXCEPTION 'Unauthorized: You can only delete your own comments.';
    END IF;
END;
$$ LANGUAGE plpgsql;

-- get comments for reviews
DROP FUNCTION IF EXISTS get_comments_for_review(INTEGER);

CREATE OR REPLACE FUNCTION get_comments_for_review(p_review_id INTEGER)
RETURNS TABLE (
    id INTEGER,
    review_id INTEGER,
    member_id INTEGER,
    member_username CHARACTER VARYING(50),
    content TEXT,
    parent_id INTEGER,
    created_at TIMESTAMP
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        c.id,
        c.review_id,
        c.member_id,
        m.username AS member_username,
        c.content,
        c.parent_id,
        c.created_at
    FROM
        comment c
    JOIN
        member m ON c.member_id = m.id
    WHERE
        c.review_id = p_review_id
    ORDER BY
        c.created_at ASC;
END;
$$ LANGUAGE plpgsql;

-- create_comment
DROP FUNCTION IF EXISTS create_comment(INTEGER, INTEGER, TEXT, INTEGER);

CREATE OR REPLACE FUNCTION create_comment(
    p_review_id INTEGER,
    p_member_id INTEGER,
    p_content TEXT,
    p_parent_id INTEGER DEFAULT NULL
)
RETURNS SETOF comment AS $$
DECLARE
    is_creator BOOLEAN;
    v_new_comment comment;
BEGIN
    SELECT is_review_creator(p_review_id, p_member_id) INTO is_creator;

    IF p_parent_id IS NULL AND is_creator THEN
        RAISE EXCEPTION 'Review creator cannot directly comment on their own review.';
    END IF;

    INSERT INTO comment (review_id, member_id, content, parent_id)
    VALUES (p_review_id, p_member_id, p_content, p_parent_id)
    RETURNING * INTO v_new_comment;

    RETURN NEXT v_new_comment;

END;
$$ LANGUAGE plpgsql;

-- create_review function 
DROP FUNCTION IF EXISTS create_review(INTEGER, INTEGER, INTEGER, TEXT);

CREATE OR REPLACE FUNCTION create_review(
    p_member_id INTEGER,
    p_product_id INTEGER,
    p_rating INTEGER,
    p_content TEXT
)
RETURNS review AS $$
DECLARE
    v_has_purchased_and_completed BOOLEAN;
    v_has_reviewed_already BOOLEAN;
    v_new_review review;
BEGIN
    SELECT EXISTS (
        SELECT 1
        FROM sale_order so
        JOIN sale_order_item soi ON so.id = soi.sale_order_id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED' 
    ) INTO v_has_purchased_and_completed;

    IF NOT v_has_purchased_and_completed THEN
        RAISE EXCEPTION 'Member must have purchased this product, and the order must be completed, to leave a review.';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM review
        WHERE member_id = p_member_id AND product_id = p_product_id
    ) INTO v_has_reviewed_already;

    IF v_has_reviewed_already THEN
        RAISE EXCEPTION 'You have already reviewed this product. Each member can only leave one review per product.';
    END IF;

    INSERT INTO review (member_id, product_id, rating, content)
    VALUES (p_member_id, p_product_id, p_rating, p_content)
    RETURNING * INTO v_new_review;

    RETURN v_new_review;

END;
$$ LANGUAGE plpgsql;


DROP FUNCTION IF EXISTS update_review(INTEGER, INTEGER, INTEGER, TEXT);
-- update_review
CREATE OR REPLACE FUNCTION update_review(
    p_review_id INTEGER,
    p_member_id INTEGER,
    p_rating INTEGER,
    p_content TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
    v_review_exists BOOLEAN;
BEGIN
    SELECT EXISTS (SELECT 1 FROM review WHERE id = p_review_id AND member_id = p_member_id)
    INTO v_review_exists;

    IF NOT v_review_exists THEN
        RAISE EXCEPTION 'Review not found or you do not have permission to update it.';
    END IF;

    UPDATE review
    SET
        rating = p_rating,
        content = p_content,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = p_review_id AND member_id = p_member_id;

    RETURN FOUND;
EXCEPTION
    WHEN OTHERS THEN
        RAISE EXCEPTION 'Error updating review: %', SQLERRM;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION update_comment(
    p_comment_id INT,
    p_member_id INT,
    p_new_content TEXT
)
RETURNS TABLE (
    returned_comment_id INT,
    review_id INT,
    member_id INT,
    content TEXT,
    parent_id INT,
    created_at TIMESTAMP -- CHANGED: From TIMESTAMPTZ to TIMESTAMP
) AS $$
DECLARE
    v_creator_member_id INT;
BEGIN
    SELECT c.member_id INTO v_creator_member_id
    FROM comment c
    WHERE c.id = p_comment_id;

    IF v_creator_member_id IS NULL THEN
        RETURN QUERY SELECT NULL::INT AS returned_comment_id,
                            NULL::INT AS review_id,
                            NULL::INT AS member_id,
                            NULL::TEXT AS content,
                            NULL::INT AS parent_id,
                            NULL::TIMESTAMP AS created_at
                     WHERE FALSE;
    ELSE
        IF v_creator_member_id <> p_member_id THEN
            RAISE EXCEPTION 'Unauthorized: You can only update your own comments.';
        END IF;

        RETURN QUERY
        UPDATE comment
        SET
            content = p_new_content
        WHERE
            id = p_comment_id
        RETURNING
            comment.id AS returned_comment_id,
            comment.review_id,
            comment.member_id,
            comment.content,
            comment.parent_id,
            comment.created_at;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- summary for the dashboard
CREATE OR REPLACE FUNCTION get_sale_order_summary(
    p_gender TEXT DEFAULT NULL,
    p_product_type TEXT DEFAULT NULL,
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL,
    p_min_age INTEGER DEFAULT NULL,
    p_max_age INTEGER DEFAULT NULL,
    p_sort_by TEXT DEFAULT 'total_revenue',
    p_sort_order TEXT DEFAULT 'DESC'
)
RETURNS TABLE (
    summary_type TEXT,
    total_revenue NUMERIC(18, 2),
    total_orders BIGINT,
    total_quantity_sold NUMERIC,
    average_order_value NUMERIC(18, 2),
    average_quantity_per_order NUMERIC(10, 2),
    member_count BIGINT,
    product_count BIGINT,
    member_id INTEGER,
    username VARCHAR(50),
    member_gender CHAR(1),
    member_age INTEGER,
    product_id INTEGER,
    product_name VARCHAR(255),
    product_type VARCHAR(255),
    order_status VARCHAR(10)
)
AS $$
DECLARE
    v_sql TEXT;
    v_where_clause TEXT := 'WHERE TRUE';
    v_group_by_cols TEXT := '';
    v_summary_type_expr TEXT;
    v_member_id_expr TEXT;
    v_username_expr TEXT;
    v_member_gender_expr TEXT;
    v_member_age_expr TEXT;
    v_product_id_expr TEXT;
    v_product_name_expr TEXT;
    v_product_type_expr TEXT;
    v_order_status_expr TEXT;
    v_sort_order_clause TEXT := 'ORDER BY ';
BEGIN
    IF p_gender IS NOT NULL AND p_gender != '' THEN
        v_where_clause := v_where_clause || ' AND gender = ' || quote_literal(p_gender);
    END IF;

    IF p_product_type IS NOT NULL AND p_product_type != '' THEN
        v_where_clause := v_where_clause || ' AND product_type ILIKE ' || quote_literal('%' || p_product_type || '%');
    END IF;

    IF p_start_date IS NOT NULL THEN
        v_where_clause := v_where_clause || ' AND order_datetime::DATE >= ' || quote_literal(p_start_date::TEXT);
    END IF;

    IF p_end_date IS NOT NULL THEN
        v_where_clause := v_where_clause || ' AND order_datetime::DATE <= ' || quote_literal(p_end_date::TEXT);
    END IF;

    IF p_min_age IS NOT NULL THEN
        v_where_clause := v_where_clause || ' AND member_age_at_summary >= ' || p_min_age;
    END IF;
    IF p_max_age IS NOT NULL THEN
        v_where_clause := v_where_clause || ' AND member_age_at_summary <= ' || p_max_age;
    END IF;

    IF p_sort_by ILIKE '%member%' OR p_sort_by ILIKE '%orders%' OR p_sort_by ILIKE '%spending%' THEN
        v_group_by_cols := ' GROUP BY member_id, username, gender, member_age_at_summary ';
        v_summary_type_expr := '''By Member''';
        v_member_id_expr := 'member_id';
        v_username_expr := 'username';
        v_member_gender_expr := 'gender';
        v_member_age_expr := 'member_age_at_summary';
        v_product_id_expr := 'NULL::INTEGER';
        v_product_name_expr := 'NULL::VARCHAR(255)';
        v_product_type_expr := 'NULL::VARCHAR(255)';
        v_order_status_expr := 'NULL::VARCHAR(10)';
    ELSIF p_sort_by ILIKE '%product%' OR p_sort_by ILIKE '%sales%' THEN
        v_group_by_cols := ' GROUP BY product_id, product_name, product_type ';
        v_summary_type_expr := '''By Product''';
        v_member_id_expr := 'NULL::INTEGER';
        v_username_expr := 'NULL::VARCHAR(50)';
        v_member_gender_expr := 'NULL::CHAR(1)';
        v_member_age_expr := 'NULL::INTEGER';
        v_product_id_expr := 'product_id';
        v_product_name_expr := 'product_name';
        v_product_type_expr := 'product_type';
        v_order_status_expr := 'NULL::VARCHAR(10)';
    ELSIF p_sort_by ILIKE '%gender%' THEN
        v_group_by_cols := ' GROUP BY gender ';
        v_summary_type_expr := '''By Gender''';
        v_member_id_expr := 'NULL::INTEGER';
        v_username_expr := 'NULL::VARCHAR(50)';
        v_member_gender_expr := 'gender';
        v_member_age_expr := 'NULL::INTEGER';
        v_product_id_expr := 'NULL::INTEGER';
        v_product_name_expr := 'NULL::VARCHAR(255)';
        v_product_type_expr := 'NULL::VARCHAR(255)';
        v_order_status_expr := 'NULL::VARCHAR(10)';
    ELSIF p_sort_by ILIKE '%status%' THEN
        v_group_by_cols := ' GROUP BY order_status ';
        v_summary_type_expr := '''By Order Status''';
        v_member_id_expr := 'NULL::INTEGER';
        v_username_expr := 'NULL::VARCHAR(50)';
        v_member_gender_expr := 'NULL::CHAR(1)';
        v_member_age_expr := 'NULL::INTEGER';
        v_product_id_expr := 'NULL::INTEGER';
        v_product_name_expr := 'NULL::VARCHAR(255)';
        v_product_type_expr := 'NULL::VARCHAR(255)';
        v_order_status_expr := 'order_status';
    ELSE
        v_group_by_cols := '';
        v_summary_type_expr := '''Overall Summary''';
        v_member_id_expr := 'NULL::INTEGER';
        v_username_expr := 'NULL::VARCHAR(50)';
        v_member_gender_expr := 'NULL::CHAR(1)';
        v_member_age_expr := 'NULL::INTEGER';
        v_product_id_expr := 'NULL::INTEGER';
        v_product_name_expr := 'NULL::VARCHAR(255)';
        v_product_type_expr := 'NULL::VARCHAR(255)';
        v_order_status_expr := 'NULL::VARCHAR(10)';
    END IF;

    IF p_sort_by = 'total_revenue' THEN
        v_sort_order_clause := v_sort_order_clause || 'total_revenue ' || p_sort_order;
    ELSIF p_sort_by = 'total_orders' THEN
        v_sort_order_clause := v_sort_order_clause || 'total_orders ' || p_sort_order;
    ELSIF p_sort_by = 'total_quantity_sold' THEN
        v_sort_order_clause := v_sort_order_clause || 'total_quantity_sold ' || p_sort_order;
    ELSIF p_sort_by = 'average_order_value' THEN
        v_sort_order_clause := v_sort_order_clause || 'average_order_value ' || p_sort_order;
    ELSIF p_sort_by = 'average_quantity_per_order' THEN
        v_sort_order_clause := v_sort_order_clause || 'average_quantity_per_order ' || p_sort_order;
    ELSIF p_sort_by = 'member_count' THEN
        v_sort_order_clause := v_sort_order_clause || 'member_count ' || p_sort_order;
    ELSIF p_sort_by = 'product_count' THEN
        v_sort_order_clause := v_sort_order_clause || 'product_count ' || p_sort_order;
    ELSIF p_sort_by = 'member_id' AND v_group_by_cols LIKE '%member_id%' THEN
        v_sort_order_clause := v_sort_order_clause || 'member_id ' || p_sort_order;
    ELSIF p_sort_by = 'username' AND v_group_by_cols LIKE '%username%' THEN
        v_sort_order_clause := v_sort_order_clause || 'username ' || p_sort_order;
    ELSIF p_sort_by = 'member_gender' AND v_group_by_cols LIKE '%gender%' THEN
        v_sort_order_clause := v_sort_order_clause || 'member_gender ' || p_sort_order;
    ELSIF p_sort_by = 'member_age' AND v_group_by_cols LIKE '%member_age_at_summary%' THEN
        v_sort_order_clause := v_sort_order_clause || 'member_age ' || p_sort_order;
    ELSIF p_sort_by = 'product_id' AND v_group_by_cols LIKE '%product_id%' THEN
        v_sort_order_clause := v_sort_order_clause || 'product_id ' || p_sort_order;
    ELSIF p_sort_by = 'product_name' AND v_group_by_cols LIKE '%product_name%' THEN
        v_sort_order_clause := v_sort_order_clause || 'product_name ' || p_sort_order;
    ELSIF p_sort_by = 'product_type' AND v_group_by_cols LIKE '%product_type%' THEN
        v_sort_order_clause := v_sort_order_clause || 'product_type ' || p_sort_order;
    ELSIF p_sort_by = 'order_status' AND v_group_by_cols LIKE '%order_status%' THEN
        v_sort_order_clause := v_sort_order_clause || 'order_status ' || p_sort_order;
    ELSE
        v_sort_order_clause := v_sort_order_clause || 'total_revenue DESC';
    END IF;

    v_sql := '
    WITH OrderItemsData AS (
        SELECT
            soi.sale_order_id,
            soi.product_id,
            soi.quantity,
            p.unit_price,
            (soi.quantity * p.unit_price)::NUMERIC(18, 2) AS item_revenue,
            so.member_id,
            so.order_datetime,
            so.status AS order_status,
            m.username,
            m.gender,
            p.name AS product_name,
            p.product_type,
            EXTRACT(YEAR FROM AGE(CURRENT_DATE, m.dob))::INTEGER AS member_age_at_summary
        FROM
            sale_order_item soi
        JOIN
            sale_order so ON soi.sale_order_id = so.id
        JOIN
            member m ON so.member_id = m.id
        JOIN
            product p ON soi.product_id = p.id
    )
    SELECT
        ' || v_summary_type_expr || ' AS summary_type,
        SUM(item_revenue)::NUMERIC(18, 2) AS total_revenue,
        COUNT(DISTINCT sale_order_id) AS total_orders,
        SUM(quantity)::NUMERIC AS total_quantity_sold,
        AVG(item_revenue)::NUMERIC(18, 2) AS average_order_value,
        AVG(quantity)::NUMERIC(10, 2) AS average_quantity_per_order,
        COUNT(DISTINCT member_id) AS member_count,
        COUNT(DISTINCT product_id) AS product_count,
        ' || v_member_id_expr || ' AS member_id,
        ' || v_username_expr || ' AS username,
        ' || v_member_gender_expr || ' AS member_gender,
        ' || v_member_age_expr || ' AS member_age,
        ' || v_product_id_expr || ' AS product_id,
        ' || v_product_name_expr || ' AS product_name,
        ' || v_product_type_expr || ' AS product_type,
        ' || v_order_status_expr || ' AS order_status
    FROM
        OrderItemsData ' || v_where_clause || v_group_by_cols || '
    ' || v_sort_order_clause || ';';

    RETURN QUERY EXECUTE v_sql;
END;
$$ LANGUAGE plpgsql;


