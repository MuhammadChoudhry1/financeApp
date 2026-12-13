from contextlib import closing
from flask import request, jsonify, make_response, current_app as app
from functools import wraps
import jwt
import pyodbc
from globals import conn_str


def is_blacklisted(token):
    with closing(pyodbc.connect(conn_str, autocommit=True)) as connection:
        result = connection.cursor().execute("SELECT COUNT(*) FROM blacklist WHERE token = ?", token).fetchone()
        return result[0] > 0

def jwt_required(f):
    @wraps(f)
    def jwt_required_wrapper(*args, **kwargs):
        token = request.headers.get('x-access-token')
        if not token:
            return make_response(jsonify({'error': 'Token is missing'}), 403)

        try:
            data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=["HS256"])

        except jwt.InvalidTokenError:
            return make_response(jsonify({'error': 'Token is invalid'}), 403)

        if is_blacklisted(token):
            return make_response(jsonify({'error': 'Token is blacklisted'}), 403)

        return f(*args, **kwargs, username=data['user'])
    
    return jwt_required_wrapper

def login_required(f):
    @wraps(f)
    def login_required_wrapper(*args, **kwargs):
        try:
            token = request.headers.get('x-access-token')
            if not token:
                return make_response(jsonify({"error": "Token is missing"}), 401)

            decoded_token = jwt.decode(token, app.config['SECRET_KEY'], algorithms=["HS256"])
            if is_blacklisted(token):
                return make_response(jsonify({"error": "Token is blacklisted"}), 401)

            return f(*args, **kwargs, username=decoded_token['user'])
        except jwt.InvalidTokenError:
            return make_response(jsonify({"error": "Invalid token"}), 401)
        except Exception as e:
            return make_response(jsonify({"error": "Internal server error"}), 500)
    
    return login_required_wrapper

def log_request(f):
    @wraps(f)
    def log_request_wrapper(*args, **kwargs):
        print("Request Headers:", request.headers)
        print("Request Form Data:", request.form)
        return f(*args, **kwargs)
    
    return log_request_wrapper

if __name__ == "__main__":
    app.run(debug=True)
