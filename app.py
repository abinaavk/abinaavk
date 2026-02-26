from flask import Flask, render_template, request, flash, redirect, url_for, jsonify, send_from_directory
from flask_compress import Compress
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
import threading
import logging

# Load environment variables from .env file
load_dotenv()

# Initialize Flask app
app = Flask(__name__)
# Maximize static file caching (1 year)
app.config['SEND_FILE_MAX_AGE_DEFAULT'] = 31536000
# Enable Gzip/Brotli compression
Compress(app)

# Configure logging
log_format = '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
logging.basicConfig(
    level=logging.INFO,
    format=log_format,
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler('app.log', encoding='utf-8')
    ]
)
logger = logging.getLogger(__name__)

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
    logger.warning("Email credentials not set. Email functionality will be disabled.")

# --- DATA LOADING WITH CACHING ---
_data_cache = None
_data_timestamp = None
_data_lock = threading.Lock()


def load_data():
    global _data_cache, _data_timestamp

    with _data_lock:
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

        except (FileNotFoundError, json.JSONDecodeError, Exception) as e:
            logger.error(f"Error loading data.json: {e}")
            # Return minimal safe structure to prevent template crashes
            # Fallback values are set to ensure basic functionality even if JSON is corrupted
            return {
                "profile": {
                    "name": "Abinaav K.",
                    "title": "Systems Architect | IoT Engineer",
                    "email": "gaiake.abinaav@gmail.com",
                    "social": {
                        "github": "https://github.com/Abinaav-K876",
                        "instagram": "https://instagram.com/abinaavk"
                    }
                },
                "redirects": {
                    "/github": "https://github.com/Abinaav-K876",
                    "/instagram": "https://instagram.com/abinaavk",
                    "/email": "mailto:gaiake.abinaav@gmail.com"
                },
                "pages": {
                    "home": {
                        "hero_title": "Hi, I'm Abinaav.",
                        "hero_subtitle": "Systems Architect & IoT Engineer",
                        "hero_cta": "See My Work",
                        "stats": {"projects": "15+", "tech_stacks": "8+", "awards": "12+"}
                    },
                    "academic": {"title": "Journey", "subtitle": "Academic Path", "perks": [], "awards": {"tech": [], "cultural": [], "sports": []}},
                    "about": {"bio": "Student & Developer", "skills": {}, "education": []}
                },
                "projects": [],
                "contact": {"header": "Get in Touch", "text": "Let's talk!", "cta": "Send Message"},
                "collaborators": [],
                "meta": {"version": "1.3.7", "last_updated": "2026-02-26"}
            }


@app.context_processor
def inject_global_data():
    """Inject global template variables"""
    data = load_data()
    return dict(
        profile=data.get('profile', {}),
        redirects=data.get('redirects', {}),
        meta=data.get('meta', {}),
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
    # Default configuration to user-specified values if env vars are missing
    sender_email = os.environ.get("MY_EMAIL")
    sender_password = os.environ.get("MY_PASSWORD")
    receiver_email = os.environ.get("RECEIVER_EMAIL")

    if not sender_email or not sender_password:
        logger.error("Error: Email credentials missing.")
        return False

    if not receiver_email:
        receiver_email = sender_email

    subject_map = {
        'collaboration': 'Project Collaboration',
        'internship': 'Internship Opportunity',
        'freelance': 'Freelance Project',
        'consultation': 'Technical Consultation',
        'other': 'General Inquiry'
    }
    topic_display = subject_map.get(subject, 'General Inquiry')
    
    # Common CSS for consistent modern styling
    email_style = """
    <style>
        body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; margin: 0; padding: 0; background-color: #f4f4f5; color: #18181b; }
        .container { max-width: 600px; margin: 20px auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); border: 1px solid #e4e4e7; }
        .header { background-color: #0a0a0a; color: #ffffff; padding: 30px; text-align: center; }
        .header h1 { margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -0.025em; }
        .header p { margin: 8px 0 0; color: #a1a1aa; font-size: 14px; }
        .content { padding: 40px 30px; }
        .greeting { font-size: 18px; font-weight: 600; margin-bottom: 20px; color: #0a0a0a; }
        .message-card { background-color: #fafafa; padding: 20px; border-left: 4px solid #0a0a0a; border-radius: 4px; margin: 25px 0; font-style: italic; color: #3f3f46; line-height: 1.6; }
        .details-grid { display: grid; grid-template-columns: auto 1fr; gap: 12px 24px; margin-bottom: 30px; font-size: 14px; }
        .label { font-weight: 600; color: #71717a; }
        .value { color: #18181b; }
        .btn { display: inline-block; background-color: #0a0a0a; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; margin-top: 10px; font-size: 14px; transition: opacity 0.2s; }
        .btn:hover { opacity: 0.9; }
        .footer { background-color: #f4f4f5; padding: 24px; text-align: center; font-size: 12px; color: #71717a; border-top: 1px solid #e4e4e7; }
        .footer a { color: #0a0a0a; text-decoration: none; font-weight: 500; }
        @media only screen and (max-width: 600px) {
            .container { margin: 0; border-radius: 0; width: 100%; border: none; }
            .content { padding: 24px 20px; }
        }
    </style>
    """

    # --- 1. Prepare Admin Notification Email ---
    admin_msg = MIMEMultipart('alternative')
    admin_msg['From'] = f"Portfolio Bot <{sender_email}>"
    admin_msg['To'] = receiver_email
    admin_msg['Subject'] = f"New Contact: {topic_display} from {name}"
    admin_msg['Reply-To'] = visitor_email

    try:
        first_name = name.split()[0] if name else "Visitor"
    except IndexError:
        first_name = "Visitor"

    admin_text = f"""
    New Inquiry from {name}
    Topic: {topic_display}
    Time: {datetime.now().strftime('%B %d, %Y at %I:%M %p')}
    
    Message:
    {message_body}
    
    Reply to: {visitor_email}
    """

    admin_html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        {email_style}
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>New Inquiry</h1>
                <p>Received via Abinaav K. Portfolio</p>
            </div>
            <div class="content">
                <div class="greeting">Hello Abinaav,</div>
                <p>You have received a new message via your portfolio contact form.</p>
                
                <div class="details-grid">
                    <div class="label">Name:</div><div class="value">{name}</div>
                    <div class="label">Email:</div><div class="value"><a href="mailto:{visitor_email}" style="color: #0a0a0a;">{visitor_email}</a></div>
                    <div class="label">Topic:</div><div class="value">{topic_display}</div>
                    <div class="label">Time:</div><div class="value">{datetime.now().strftime('%B %d, %Y at %I:%M %p')}</div>
                </div>

                <div class="label">Message:</div>
                <div class="message-card">
                    "{message_body}"
                </div>
                
                <div style="text-align: center;">
                    <a href="mailto:{visitor_email}?subject=Re: {topic_display} - Abinaav K." class="btn">Reply to {first_name}</a>
                </div>
            </div>
            <div class="footer">
                &copy; {datetime.now().year} Abinaav K. Portfolio System
            </div>
        </div>
    </body>
    </html>
    """
    admin_msg.attach(MIMEText(admin_text, 'plain'))
    admin_msg.attach(MIMEText(admin_html, 'html'))

    # --- 2. Prepare User Confirmation Email ---
    user_msg = MIMEMultipart('alternative')
    user_msg['From'] = f"Abinaav K. <{sender_email}>"
    user_msg['To'] = visitor_email
    user_msg['Subject'] = f"Thanks for connecting! (Re: {topic_display})"
    
    user_text = f"""
    Hi {first_name},
    
    Thank you for reaching out! I have successfully received your message regarding {topic_display}.
    
    Your Message:
    "{message_body}"
    
    I review all inquiries personally and will get back to you as soon as possible.
    
    Best regards,
    Abinaav K.
    https://abinaavk.com
    """

    user_html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        {email_style}
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>Abinaav K.</h1>
                <p>Systems Architect | IoT Engineer</p>
            </div>
            <div class="content">
                <div class="greeting">Hi {first_name},</div>
                <p>Thank you for reaching out! I have successfully received your message regarding <strong>{topic_display}</strong>.</p>
                <p>I appreciate your interest in my work. I review all inquiries personally and will get back to you as soon as possible, usually within 24 hours.</p>
                
                <div class="label" style="margin-top: 24px;">Your Message:</div>
                <div class="message-card">
                    "{message_body}"
                </div>

                <p style="margin-top: 30px;">In the meantime, feel free to explore my latest projects or connect with me on social media.</p>
                
                <div style="text-align: center; margin-top: 24px;">
                    <a href="https://abinaavk.com" class="btn">Return to Portfolio</a>
                </div>
            </div>
            <div class="footer">
                <p>Connect with me:</p>
                <p>
                    <a href="https://github.com/Abinaav-K876" style="margin: 0 10px;">GitHub</a> | 
                    <a href="https://instagram.com/abinaavk" style="margin: 0 10px;">Instagram</a>
                </p>
                <p style="margin-top: 20px; opacity: 0.6;">&copy; {datetime.now().year} Abinaav K. All rights reserved.</p>
            </div>
        </div>
    </body>
    </html>
    """
    user_msg.attach(MIMEText(user_text, 'plain'))
    user_msg.attach(MIMEText(user_html, 'html'))

    # --- 3. Send Emails ---
    try:
        logger.info(f"Connecting to SMTP server: {SMTP_SERVER}:{SMTP_PORT}")
        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT, timeout=20) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            
            logger.info(f"Authenticating as {sender_email}")
            server.login(sender_email, sender_password)
            
            logger.info(f"Sending admin notification to {receiver_email}")
            server.send_message(admin_msg)
            
            logger.info(f"Sending visitor confirmation to {visitor_email}")
            server.send_message(user_msg)
            
        logger.info("Email delivery cycle complete.")
        return True

    except smtplib.SMTPAuthenticationError:
        logger.error(f"SMTP Authentication Error for {sender_email}. Check App Password.")
        return False
    except smtplib.SMTPConnectError:
        logger.error(f"SMTP Connection Error: Could not connect to {SMTP_SERVER}:{SMTP_PORT}")
        return False
    except smtplib.SMTPServerDisconnected:
        logger.error("SMTP Server disconnected unexpectedly.")
        return False
    except smtplib.SMTPException as e:
        logger.error(f"SMTP Error: {str(e)}")
        return False
    except Exception as e:
        logger.error(f"Unexpected Email Error: {type(e).__name__} - {str(e)}")
        import traceback
        logger.error(traceback.format_exc())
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
        target = redirects[redirect_key]
        if target.startswith('mailto:'):
            # For mailto redirects, direct 302 can be problematic in many browsers
            return f'<html><head><meta http-equiv="refresh" content="0;url={target}"></head><body><p>Opening mail client... If nothing happens, <a href="{target}">click here</a>.</p></body></html>'
        return redirect(target, code=302)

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


# --- SEO & STATIC ASSETS ---
@app.route('/robots.txt')
def robots():
    return send_from_directory(app.static_folder, 'robots.txt')


@app.route('/sitemap.xml')
def sitemap():
    return send_from_directory(app.static_folder, 'sitemap.xml')


@app.route('/favicon.ico')
def favicon():
    return send_from_directory(os.path.join(app.root_path, 'static', 'images'),
                                'profile.webp', mimetype='image/webp')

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

    port = int(os.environ.get('PORT', 8083))
    # Use FLASK_DEBUG or default to False in production
    debug = os.environ.get('FLASK_DEBUG', '0') == '1'

    app.run(host='0.0.0.0', port=8083, debug=debug)
