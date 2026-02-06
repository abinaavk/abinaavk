from flask import Flask, render_template, request, flash, redirect, url_for, jsonify
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_talisman import Talisman
from werkzeug.middleware.proxy_fix import ProxyFix
from dotenv import load_dotenv
import json
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import os
from datetime import datetime
import re
import sys

# Load environment variables from .env file
load_dotenv()

# Initialize Flask app
app = Flask(__name__)

# --- SECURITY CONFIGURATION ---
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)

# Secret key from environment
app.secret_key = os.environ.get('SECRET_KEY')
if not app.secret_key:
    raise ValueError("SECRET_KEY must be set in .env file")

# Security Headers - Only enable in production
if os.environ.get('FLASK_ENV') == 'production':
    csp = {
        'default-src': "'self'",
        'style-src': ["'self'", 'https://fonts.googleapis.com', "'unsafe-inline'"],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
        'script-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'https:'],
        'connect-src': "'self'"
    }
    Talisman(app, content_security_policy=csp, force_https=True)

# Rate limiting
limiter = Limiter(
    app=app,
    key_func=get_remote_address,
    default_limits=["200 per day", "50 per hour"],
    storage_uri="memory://"
)

# --- EMAIL CONFIGURATION ---
SMTP_SERVER = os.environ.get("SMTP_SERVER", "smtp.gmail.com")
SMTP_PORT = int(os.environ.get("SMTP_PORT", 587))
SENDER_EMAIL = os.environ.get("MY_EMAIL")
SENDER_PASSWORD = os.environ.get("MY_PASSWORD")
RECEIVER_EMAIL = os.environ.get("RECEIVER_EMAIL", SENDER_EMAIL)

if not SENDER_EMAIL or not SENDER_PASSWORD:
    pass

# --- DATA LOADING WITH CACHING ---
_data_cache = None
_data_timestamp = None


def load_data():
    global _data_cache, _data_timestamp

    try:
        data_file = os.path.join(os.path.dirname(__file__), 'data.json')

        # Check if file has been modified
        current_mtime = os.path.getmtime(data_file)

        # Return cached data if file hasn't changed
        if _data_cache and _data_timestamp == current_mtime:
            return _data_cache

        # Load fresh data
        with open(data_file, 'r', encoding='utf-8') as f:
            _data_cache = json.load(f)
            _data_timestamp = current_mtime
            return _data_cache

    except FileNotFoundError:
        return {}
    except json.JSONDecodeError as e:
        return {}
    except Exception as e:
        return {}


@app.context_processor
def inject_global_data():
    """Inject global template variables"""
    data = load_data()
    return dict(
        profile=data.get('profile', {}),
        redirects=data.get('redirects', {}),
        current_year=datetime.now().year
    )


# --- VALIDATION FUNCTIONS ---
def validate_email(email):
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None


def validate_message(message):
    if not message or len(message.strip()) < 10:
        return False, "Message must be at least 10 characters"
    if len(message) > 2000:
        return False, "Message is too long (max 2000 characters)"
    return True, ""


def sanitize_input(text):
    if not text:
        return ""
    # Remove HTML tags
    text = re.sub(r'<[^>]+>', '', text)
    return text.strip()[:2000]


# --- TEMPLATE FILTERS ---
@app.template_filter('zfill')
def zfill_filter(value, width=2):
    try:
        return str(int(value)).zfill(width)
    except (ValueError, TypeError):
        return str(value)


@app.template_filter('format_date')
def format_date(value, format='%B %d, %Y'):
    if isinstance(value, datetime):
        return value.strftime(format)
    return value


# --- MAIN ROUTES ---
@app.route('/', methods=['GET', 'POST'])
@limiter.limit("5 per minute", methods=['POST'])
def home():
    data = load_data()

    if request.method == 'POST':
        # Get and sanitize form data
        name = sanitize_input(request.form.get('name', ''))
        visitor_email = sanitize_input(request.form.get('email', ''))
        subject = sanitize_input(request.form.get('subject', 'other'))
        message_body = sanitize_input(request.form.get('message', ''))

        # Validation
        errors = []
        if not name or len(name) < 2:
            errors.append("Name must be at least 2 characters")
        if not validate_email(visitor_email):
            errors.append("Invalid email address")
        is_valid, msg_error = validate_message(message_body)
        if not is_valid:
            errors.append(msg_error)

        if errors:
            for error in errors:
                flash(error, "error")
            return redirect(url_for('home') + '#contact')

        # Send email
        try:
            success = send_contact_email(name, visitor_email, message_body, subject)
            if success:
                flash("Message Transmitted Successfully!", "success")
            else:
                flash("Failed to send message. Please try again.", "error")
        except Exception as e:
            flash("System error. Please try again later.", "error")

        return redirect(url_for('home') + '#contact')

    # Render SPA
    return render_template(
        'index.html',
        page_data=data.get('pages', {}),
        projects=data.get('projects', []),
        contact=data.get('contact', {}),
        collaborators=data.get('collaborators', [])
    )


def send_contact_email(name, visitor_email, message_body, subject='other'):
    if not SENDER_EMAIL or not SENDER_PASSWORD:
        return False

    subject_map = {
        'collaboration': 'Project Collaboration',
        'internship': 'Internship Opportunity',
        'freelance': 'Freelance Project',
        'consultation': 'Technical Consultation',
        'other': 'General Inquiry'
    }
    email_subject = subject_map.get(subject, 'General Inquiry')

    try:
        msg = MIMEMultipart('alternative')
        msg['From'] = f"Portfolio <{SENDER_EMAIL}>"
        msg['To'] = RECEIVER_EMAIL
        msg['Subject'] = f"{email_subject} - {name}"
        msg['Reply-To'] = visitor_email

        text_body = f"""
New Contact: {email_subject}

From: {name}
Email: {visitor_email}
Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S IST')}

Message:
{message_body}

---
Reply directly to this email to respond to {name}
"""

        html_body = f"""
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background: #0a0a0a; color: #fff; padding: 20px; border-radius: 8px 8px 0 0;">
        <h2 style="margin: 0;">New Portfolio Contact</h2>
    </div>
    <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px;">
        <p><strong>Type:</strong> {email_subject}</p>
        <p><strong>From:</strong> {name}</p>
        <p><strong>Email:</strong> <a href="mailto:{visitor_email}">{visitor_email}</a></p>
        <p><strong>Time:</strong> {datetime.now().strftime('%B %d, %Y at %I:%M %p IST')}</p>
        <div style="background: #fff; padding: 20px; border-left: 4px solid #0a0a0a; margin-top: 20px;">
            <p><strong>Message:</strong></p>
            <p style="white-space: pre-wrap;">{message_body}</p>
        </div>
        <p style="text-align: center; margin-top: 20px;">
            <a href="mailto:{visitor_email}?subject=Re: {email_subject}" 
               style="background: #0a0a0a; color: #fff; padding: 12px 24px; border-radius: 25px; text-decoration: none; display: inline-block;">
               Reply to {name.split()[0]}
            </a>
        </p>
    </div>
</body>
</html>
"""

        msg.attach(MIMEText(text_body, 'plain'))
        msg.attach(MIMEText(html_body, 'html'))

        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(SENDER_EMAIL, SENDER_PASSWORD)
            server.send_message(msg)

        return True

    except smtplib.SMTPAuthenticationError:
        return False
    except Exception as e:
        return False


# --- API ENDPOINTS ---
@app.route('/api/contact', methods=['POST'])
@limiter.limit("3 per minute")
def api_contact():
    try:
        data = request.get_json()
        if not data:
            return jsonify({'success': False, 'error': 'Invalid request'}), 400

        name = sanitize_input(data.get('name', ''))
        visitor_email = sanitize_input(data.get('email', ''))
        subject = sanitize_input(data.get('subject', 'other'))
        message_body = sanitize_input(data.get('message', ''))

        if not name or len(name) < 2:
            return jsonify({'success': False, 'error': 'Invalid name'}), 400
        if not validate_email(visitor_email):
            return jsonify({'success': False, 'error': 'Invalid email'}), 400
        is_valid, msg_error = validate_message(message_body)
        if not is_valid:
            return jsonify({'success': False, 'error': msg_error}), 400

        success = send_contact_email(name, visitor_email, message_body, subject)
        if success:
            return jsonify({'success': True, 'message': 'Message sent'}), 200
        else:
            return jsonify({'success': False, 'error': 'Failed to send'}), 500

    except Exception as e:
        return jsonify({'success': False, 'error': 'Server error'}), 500


@app.route('/api/projects')
def api_projects():
    data = load_data()
    return jsonify({
        'success': True,
        'count': len(data.get('projects', [])),
        'projects': data.get('projects', [])
    })


@app.route('/api/projects/<int:project_id>')
def api_project_detail(project_id):
    data = load_data()
    projects = data.get('projects', [])
    project = next((p for p in projects if p.get('id') == project_id), None)

    if project:
        return jsonify({'success': True, 'project': project})
    return jsonify({'success': False, 'error': 'Not found'}), 404


@app.route('/api/collaborators')
def api_collaborators():
    data = load_data()
    return jsonify({
        'success': True,
        'count': len(data.get('collaborators', [])),
        'collaborators': data.get('collaborators', [])
    })


@app.route('/api/collaborators/<int:collab_id>')
def api_collaborator_detail(collab_id):
    data = load_data()
    collaborators = data.get('collaborators', [])
    collaborator = next((c for c in collaborators if c.get('id') == collab_id), None)

    if collaborator:
        return jsonify({'success': True, 'collaborator': collaborator})
    return jsonify({'success': False, 'error': 'Not found'}), 404


# --- SOCIAL REDIRECTS ---
@app.route('/<path:social>')
def social_redirect(social):
    data = load_data()
    redirects = data.get('redirects', {})
    redirect_key = f"/{social}"

    if redirect_key in redirects:
        return redirect(redirects[redirect_key], code=302)

    return render_template('404.html'), 404


# --- HEALTH CHECK ---
@app.route('/health')
def health_check():
    data = load_data()
    return jsonify({
        'status': 'healthy',
        'timestamp': datetime.now().isoformat(),
        'data_loaded': bool(data),
        'projects': len(data.get('projects', [])),
        'collaborators': len(data.get('collaborators', [])),
        'email_configured': bool(SENDER_EMAIL and SENDER_PASSWORD)
    })


# --- ERROR HANDLERS ---
@app.errorhandler(404)
def not_found(e):
    if request.path.startswith('/api/'):
        return jsonify({'success': False, 'error': 'Not found'}), 404
    return render_template('404.html'), 404


@app.errorhandler(500)
def server_error(e):
    if request.path.startswith('/api/'):
        return jsonify({'success': False, 'error': 'Server error'}), 500
    return render_template('500.html'), 500


@app.errorhandler(429)
def rate_limit_exceeded(e):
    if request.path.startswith('/api/'):
        return jsonify({'success': False, 'error': 'Rate limit exceeded'}), 429
    flash('Too many requests. Please wait.', 'error')
    return redirect(url_for('home') + '#contact')


if __name__ == '__main__':
    initial_data = load_data()

    port = int(os.environ.get('PORT', 8080))
    debug = os.environ.get('FLASK_ENV') != 'production'

    app.run(host='0.0.0.0', port=port, debug=debug)
