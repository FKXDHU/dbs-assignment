require("dotenv").config();
const memberModel = require('../models/members');
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { EMPTY_RESULT_ERROR, SQL_ERROR_CODE, UNIQUE_VIOLATION_ERROR } = require('../errors'); 

const secretKey = process.env.JWT_SECRET_KEY;
const tokenDuration = process.env.JWT_EXPIRES_IN;   
const tokenAlgorithm = process.env.JWT_ALGORITHM;

module.exports.login = function (req, res, next) {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ message: 'Account Number and password are required' });
    }
    let memberData;
    memberModel.retrieveByUsername(username)
        .then(function (member) {
            if (!member) {
                throw { status: 401, message: 'Invalid Account Number or password' };
            }
            memberData = member;
            return bcrypt.compare(password, member.password);
        })
        .then(function (isMatch) {
            if (!isMatch) {
                throw { status: 401, message: 'Wrong password' };
            }
            const payload = {
                memberId: memberData.id, 
                username: memberData.username, 
                role: memberData.role, 
                timestamp: new Date() 
            };
            return new Promise(function (resolve, reject) {
                jwt.sign(
                    payload, 
                    secretKey, 
                    {
                        algorithm: tokenAlgorithm, 
                        expiresIn: tokenDuration 
                    },
                    function (err, token) {
                        if (err) reject(err);
                        else resolve(token);
                    }
                );
            });
        })
        .then(function (token) {
            return res.status(200).json({
                message: 'Login successful', 
                token, 
                username: memberData.username, 
                memberId: memberData.id, 
                role: memberData.role 
            });
        })
        .catch(function (error) {
            console.error('Login error:', error);
            if (error.status && error.message) {
                return res.status(error.status).json({ message: error.message });
            }
            return res.status(500).json({ message: 'An internal server error occurred' });
        });
};

module.exports.retrieveSalesOrderSummary = function (req, res) {
    const {gender,product_type,start_date,end_date,min_age,max_age,sort_by, sort_order} = req.query;
    console.log('Controller: Received query parameters from frontend:', req.query);
    memberModel.retrieveSalesOrderSummary({gender: gender || null, productType: product_type || null, startDate: start_date || null, endDate: end_date || null, minAge: min_age ? parseInt(min_age) : null, maxAge: max_age ? parseInt(max_age) : null, sort_by: sort_by || 'total_revenue', sort_order: sort_order || 'DESC'})
    .then(summaryData => {
        return res.json({ summaryData });
    })
    .catch(error => {
        console.error('Error in getSalesOrderSummary controller:', error);
        if (error.message && error.message.startsWith('Database Error')) {
            return res.status(500).json({ error: error.message });
        }
        return res.status(500).json({ error: error.message || 'Failed to retrieve sales order summary due to an unknown error.' });
    });
};