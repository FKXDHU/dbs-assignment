--
-- PostgreSQL database dump
--

-- Dumped from database version 16.9
-- Dumped by pg_dump version 16.9

-- Started on 2025-07-04 00:46:48 +08

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 228 (class 1259 OID 16487)
-- Name: comment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.comment (
    id integer NOT NULL,
    review_id integer,
    member_id integer,
    content text NOT NULL,
    parent_id integer,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- TOC entry 245 (class 1255 OID 16526)
-- Name: create_comment(integer, integer, text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_comment(p_review_id integer, p_member_id integer, p_content text, p_parent_id integer DEFAULT NULL::integer) RETURNS SETOF public.comment
    LANGUAGE plpgsql
    AS $$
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
$$;


--
-- TOC entry 226 (class 1259 OID 16465)
-- Name: review; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.review (
    id integer NOT NULL,
    member_id integer,
    product_id integer,
    rating integer,
    content text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT review_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- TOC entry 246 (class 1255 OID 16528)
-- Name: create_review(integer, integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_review(p_member_id integer, p_product_id integer, p_rating integer, p_content text) RETURNS public.review
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_has_purchased_and_completed BOOLEAN;
    v_has_reviewed_already BOOLEAN;
    v_new_review review;
BEGIN
    -- 1. Validate if the member has purchased this product and the order is completed
    SELECT EXISTS (
        SELECT 1
        FROM sale_order so
        -- Corrected: Use sale_order_item instead of sale_order_product
        JOIN sale_order_item soi ON so.id = soi.sale_order_id
        -- Corrected: Check status directly on sale_order table, no join to order_status needed
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED' -- Check for 'COMPLETED' status directly
    ) INTO v_has_purchased_and_completed;

    IF NOT v_has_purchased_and_completed THEN
        RAISE EXCEPTION 'Member must have purchased this product, and the order must be completed, to leave a review.';
    END IF;

    -- 2. Validate if the member has already reviewed this specific product
    SELECT EXISTS (
        SELECT 1
        FROM review
        WHERE member_id = p_member_id AND product_id = p_product_id
    ) INTO v_has_reviewed_already;

    IF v_has_reviewed_already THEN
        RAISE EXCEPTION 'You have already reviewed this product. Each member can only leave one review per product.';
    END IF;

    -- If all validations pass, proceed with creating the review
    INSERT INTO review (member_id, product_id, rating, content)
    VALUES (p_member_id, p_product_id, p_rating, p_content)
    RETURNING * INTO v_new_review;

    RETURN v_new_review;

END;
$$;


--
-- TOC entry 243 (class 1255 OID 16524)
-- Name: delete_comment(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_comment(p_comment_id integer, p_member_id integer) RETURNS boolean
    LANGUAGE plpgsql
    AS $$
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
$$;


--
-- TOC entry 231 (class 1255 OID 16518)
-- Name: delete_review(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_review(p_review_id integer, p_member_id integer) RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    DELETE FROM review
    WHERE id = p_review_id
      AND member_id = p_member_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review not found or you do not have permission to delete it';
    END IF;
END;
$$;


--
-- TOC entry 244 (class 1255 OID 16525)
-- Name: get_comments_for_review(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_comments_for_review(p_review_id integer) RETURNS TABLE(id integer, review_id integer, member_id integer, member_username character varying, content text, parent_id integer, created_at timestamp without time zone)
    LANGUAGE plpgsql
    AS $$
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
$$;


--
-- TOC entry 230 (class 1255 OID 16517)
-- Name: get_reviews(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_reviews(p_member_id integer) RETURNS TABLE(id integer, "productName" text, rating integer, "reviewText" text, "lastUpdatedDate" timestamp without time zone)
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN QUERY
    SELECT
        r.id,
        p.name::TEXT AS "productName", -- cast to TEXT here
        r.rating,
        r.content AS "reviewText",
        r.updated_at AS "lastUpdatedDate"
    FROM review r
    JOIN product p ON r.product_id = p.id
    WHERE r.member_id = p_member_id
    ORDER BY r.updated_at DESC;
END;
$$;


--
-- TOC entry 248 (class 1255 OID 16546)
-- Name: get_sale_order_summary(text, text, date, date, integer, integer, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_sale_order_summary(p_gender text DEFAULT NULL::text, p_product_type text DEFAULT NULL::text, p_start_date date DEFAULT NULL::date, p_end_date date DEFAULT NULL::date, p_min_age integer DEFAULT NULL::integer, p_max_age integer DEFAULT NULL::integer, p_sort_by text DEFAULT 'total_revenue'::text, p_sort_order text DEFAULT 'DESC'::text) RETURNS TABLE(summary_type text, total_revenue numeric, total_orders bigint, total_quantity_sold numeric, average_order_value numeric, average_quantity_per_order numeric, member_count bigint, product_count bigint, member_id integer, username character varying, member_gender character, member_age integer, product_id integer, product_name character varying, product_type character varying, order_status character varying)
    LANGUAGE plpgsql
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
$$;


--
-- TOC entry 229 (class 1255 OID 16521)
-- Name: is_review_creator(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_review_creator(p_review_id integer, p_member_id integer) RETURNS boolean
    LANGUAGE plpgsql
    AS $$
DECLARE
    creator_id INTEGER;
BEGIN
    SELECT member_id INTO creator_id FROM review WHERE id = p_review_id;
    RETURN creator_id = p_member_id;
END;
$$;


--
-- TOC entry 249 (class 1255 OID 16557)
-- Name: update_comment(integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_comment(p_comment_id integer, p_member_id integer, p_new_content text) RETURNS TABLE(returned_comment_id integer, review_id integer, member_id integer, content text, parent_id integer, created_at timestamp without time zone)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_creator_member_id INT;
BEGIN
    -- Check if the comment exists and get its creator's member_id
    SELECT c.member_id INTO v_creator_member_id
    FROM comment c
    WHERE c.id = p_comment_id;

    -- If comment not found, return empty set
    IF v_creator_member_id IS NULL THEN
        -- Explicitly name columns and cast to match RETURNS TABLE definition
        RETURN QUERY SELECT NULL::INT AS returned_comment_id,
                            NULL::INT AS review_id,
                            NULL::INT AS member_id,
                            NULL::TEXT AS content,
                            NULL::INT AS parent_id,
                            NULL::TIMESTAMP AS created_at -- CHANGED: From NULL::TIMESTAMPTZ to NULL::TIMESTAMP
                     WHERE FALSE;
    ELSE
        -- Check if the p_member_id is the creator of the comment
        IF v_creator_member_id <> p_member_id THEN
            RAISE EXCEPTION 'Unauthorized: You can only update your own comments.';
        END IF;

        -- Update the comment and return the updated row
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
$$;


--
-- TOC entry 247 (class 1255 OID 16529)
-- Name: update_review(integer, integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_review(p_review_id integer, p_member_id integer, p_rating integer, p_content text) RETURNS boolean
    LANGUAGE plpgsql
    AS $$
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
$$;


--
-- TOC entry 227 (class 1259 OID 16486)
-- Name: comment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.comment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 3778 (class 0 OID 0)
-- Dependencies: 227
-- Name: comment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.comment_id_seq OWNED BY public.comment.id;


--
-- TOC entry 215 (class 1259 OID 16399)
-- Name: member; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member (
    id integer NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(50) NOT NULL,
    dob date NOT NULL,
    password character varying(255) NOT NULL,
    role integer NOT NULL,
    gender character(1) NOT NULL
);


--
-- TOC entry 216 (class 1259 OID 16402)
-- Name: member_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.member_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 3779 (class 0 OID 0)
-- Dependencies: 216
-- Name: member_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.member_id_seq OWNED BY public.member.id;


--
-- TOC entry 217 (class 1259 OID 16403)
-- Name: member_role; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member_role (
    id integer NOT NULL,
    name character varying(25)
);


--
-- TOC entry 218 (class 1259 OID 16406)
-- Name: member_role_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.member_role_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 3780 (class 0 OID 0)
-- Dependencies: 218
-- Name: member_role_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.member_role_id_seq OWNED BY public.member_role.id;


--
-- TOC entry 219 (class 1259 OID 16407)
-- Name: product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product (
    id integer NOT NULL,
    name character varying(255),
    description text,
    unit_price numeric NOT NULL,
    stock_quantity numeric DEFAULT 0 NOT NULL,
    country character varying(100),
    product_type character varying(50),
    image_url character varying(255) DEFAULT '/images/product.png'::character varying,
    manufactured_on timestamp without time zone
);


--
-- TOC entry 220 (class 1259 OID 16414)
-- Name: product_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.product_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 3781 (class 0 OID 0)
-- Dependencies: 220
-- Name: product_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.product_id_seq OWNED BY public.product.id;


--
-- TOC entry 225 (class 1259 OID 16464)
-- Name: review_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.review_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 3782 (class 0 OID 0)
-- Dependencies: 225
-- Name: review_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.review_id_seq OWNED BY public.review.id;


--
-- TOC entry 221 (class 1259 OID 16415)
-- Name: sale_order; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sale_order (
    id integer NOT NULL,
    member_id integer,
    order_datetime timestamp without time zone NOT NULL,
    status character varying(10)
);


--
-- TOC entry 222 (class 1259 OID 16418)
-- Name: sale_order_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sale_order_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 3783 (class 0 OID 0)
-- Dependencies: 222
-- Name: sale_order_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sale_order_id_seq OWNED BY public.sale_order.id;


--
-- TOC entry 223 (class 1259 OID 16419)
-- Name: sale_order_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sale_order_item (
    id integer NOT NULL,
    sale_order_id integer NOT NULL,
    product_id integer NOT NULL,
    quantity numeric NOT NULL
);


--
-- TOC entry 224 (class 1259 OID 16424)
-- Name: sale_order_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sale_order_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 3784 (class 0 OID 0)
-- Dependencies: 224
-- Name: sale_order_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sale_order_item_id_seq OWNED BY public.sale_order_item.id;


--
-- TOC entry 3600 (class 2604 OID 16490)
-- Name: comment id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment ALTER COLUMN id SET DEFAULT nextval('public.comment_id_seq'::regclass);


--
-- TOC entry 3590 (class 2604 OID 16425)
-- Name: member id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member ALTER COLUMN id SET DEFAULT nextval('public.member_id_seq'::regclass);


--
-- TOC entry 3591 (class 2604 OID 16426)
-- Name: member_role id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_role ALTER COLUMN id SET DEFAULT nextval('public.member_role_id_seq'::regclass);


--
-- TOC entry 3592 (class 2604 OID 16427)
-- Name: product id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product ALTER COLUMN id SET DEFAULT nextval('public.product_id_seq'::regclass);


--
-- TOC entry 3597 (class 2604 OID 16468)
-- Name: review id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review ALTER COLUMN id SET DEFAULT nextval('public.review_id_seq'::regclass);


--
-- TOC entry 3595 (class 2604 OID 16428)
-- Name: sale_order id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order ALTER COLUMN id SET DEFAULT nextval('public.sale_order_id_seq'::regclass);


--
-- TOC entry 3596 (class 2604 OID 16429)
-- Name: sale_order_item id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item ALTER COLUMN id SET DEFAULT nextval('public.sale_order_item_id_seq'::regclass);


--
-- TOC entry 3620 (class 2606 OID 16495)
-- Name: comment comment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_pkey PRIMARY KEY (id);


--
-- TOC entry 3604 (class 2606 OID 16431)
-- Name: member member_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_email_key UNIQUE (email);


--
-- TOC entry 3606 (class 2606 OID 16433)
-- Name: member member_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_pkey PRIMARY KEY (id);


--
-- TOC entry 3610 (class 2606 OID 16435)
-- Name: member_role member_role_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_role
    ADD CONSTRAINT member_role_pkey PRIMARY KEY (id);


--
-- TOC entry 3608 (class 2606 OID 16437)
-- Name: member member_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_username_key UNIQUE (username);


--
-- TOC entry 3612 (class 2606 OID 16439)
-- Name: product product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product
    ADD CONSTRAINT product_pkey PRIMARY KEY (id);


--
-- TOC entry 3618 (class 2606 OID 16475)
-- Name: review review_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_pkey PRIMARY KEY (id);


--
-- TOC entry 3616 (class 2606 OID 16441)
-- Name: sale_order_item sale_order_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT sale_order_item_pkey PRIMARY KEY (id);


--
-- TOC entry 3614 (class 2606 OID 16443)
-- Name: sale_order sale_order_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT sale_order_pkey PRIMARY KEY (id);


--
-- TOC entry 3627 (class 2606 OID 16501)
-- Name: comment comment_member_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.member(id) ON DELETE CASCADE;


--
-- TOC entry 3628 (class 2606 OID 16506)
-- Name: comment comment_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.comment(id) ON DELETE CASCADE;


--
-- TOC entry 3629 (class 2606 OID 16496)
-- Name: comment comment_review_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT comment_review_id_fkey FOREIGN KEY (review_id) REFERENCES public.review(id) ON DELETE CASCADE;


--
-- TOC entry 3621 (class 2606 OID 16444)
-- Name: member fk_member_role_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT fk_member_role_id FOREIGN KEY (role) REFERENCES public.member_role(id);


--
-- TOC entry 3623 (class 2606 OID 16449)
-- Name: sale_order_item fk_sale_order_item_product; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_product FOREIGN KEY (product_id) REFERENCES public.product(id);


--
-- TOC entry 3624 (class 2606 OID 16454)
-- Name: sale_order_item fk_sale_order_item_sale_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_sale_order FOREIGN KEY (sale_order_id) REFERENCES public.sale_order(id);


--
-- TOC entry 3622 (class 2606 OID 16459)
-- Name: sale_order fk_sale_order_member; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT fk_sale_order_member FOREIGN KEY (member_id) REFERENCES public.member(id);


--
-- TOC entry 3625 (class 2606 OID 16476)
-- Name: review review_member_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.member(id) ON DELETE CASCADE;


--
-- TOC entry 3626 (class 2606 OID 16481)
-- Name: review review_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.product(id) ON DELETE CASCADE;


-- Completed on 2025-07-04 00:46:49 +08

--
-- PostgreSQL database dump complete
--

