'use strict';

// ==================== CONFIGURATION ====================
const CONFIG = {
    SCROLL_THRESHOLD: 200,
    COUNTER_DURATION: 2000,
    ALERT_DURATION: 5000,
    DEBOUNCE_DELAY: 10
};

// ==================== UTILITY FUNCTIONS ====================
const debounce = (func, delay) => {
    let timeoutId;
    return (...args) => {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => func(...args), delay);
    };
};

const throttle = (func, limit) => {
    let inThrottle;
    return (...args) => {
        if (!inThrottle) {
            func(...args);
            inThrottle = true;
            setTimeout(() => (inThrottle = false), limit);
        }
    };
};

const isTouchDevice = () => {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
};

// ==================== CUSTOM CURSOR ====================
class CustomCursor {
    constructor() {
        // Don't initialize on touch-only devices
        if (isTouchDevice() && !window.matchMedia('(pointer: fine)').matches) {
            return;
        }

        this.dot = document.querySelector('.cursor-dot');
        this.outline = document.querySelector('.cursor-outline');

        if (!this.dot || !this.outline) return;

        this.mouseX = 0;
        this.mouseY = 0;
        this.dotX = 0;
        this.dotY = 0;
        this.outlineX = 0;
        this.outlineY = 0;
        this.isActive = false;

        this.init();
    }

    init() {
        // Activate on first mouse movement (handles hybrid devices)
        const onFirstMove = () => {
            this.isActive = true;
            this.dot.style.display = 'block';
            this.outline.style.display = 'block';
            this.animate();
            window.removeEventListener('mousemove', onFirstMove);
        };
        window.addEventListener('mousemove', onFirstMove);

        // Mouse movement
        document.addEventListener('mousemove', (e) => {
            this.mouseX = e.clientX;
            this.mouseY = e.clientY;
        });

        // Hide on touch (switch back to touch mode)
        document.addEventListener('touchstart', () => {
            this.isActive = false;
            this.dot.style.display = 'none';
            this.outline.style.display = 'none';
        }, { passive: true });

        // Hide on mouse leave
        document.addEventListener('mouseleave', () => {
            this.dot.style.opacity = '0';
            this.outline.style.opacity = '0';
        });

        document.addEventListener('mouseenter', () => {
            if (this.isActive) {
                this.dot.style.opacity = '1';
                this.outline.style.opacity = '0.5';
            }
        });

        // Click animation
        document.addEventListener('mousedown', () => {
            this.dot.classList.add('click');
            this.outline.classList.add('click');
        });

        document.addEventListener('mouseup', () => {
            this.dot.classList.remove('click');
            this.outline.classList.remove('click');
        });

        this.addHoverEffects();
        this.updateCursorTheme();
    }

    animate() {
        if (!this.isActive) return;

        // Smooth following with different speeds
        this.dotX += (this.mouseX - this.dotX) * 1;
        this.dotY += (this.mouseY - this.dotY) * 1;
        this.outlineX += (this.mouseX - this.outlineX) * 0.15;
        this.outlineY += (this.mouseY - this.outlineY) * 0.15;

        this.dot.style.left = `${this.dotX}px`;
        this.dot.style.top = `${this.dotY}px`;
        this.outline.style.left = `${this.outlineX}px`;
        this.outline.style.top = `${this.outlineY}px`;

        requestAnimationFrame(() => this.animate());
    }

    addHoverEffects() {
        const interactive = 'a, button, .card, .project-card, .award-item, .tag, .contact-method, input, textarea, select, .btn, .nav-link, .collaborator-item, .theme-toggle';

        document.querySelectorAll(interactive).forEach(el => {
            el.addEventListener('mouseenter', () => {
                this.dot.classList.add('hover');
                this.outline.classList.add('hover');
            });

            el.addEventListener('mouseleave', () => {
                this.dot.classList.remove('hover');
                this.outline.classList.remove('hover');
            });
        });
    }

    updateCursorTheme() {
        // Update cursor when theme changes
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.attributeName === 'data-theme') {
                    const theme = document.documentElement.getAttribute('data-theme');
                    // Cursor automatically updates via CSS variables
                }
            });
        });

        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ['data-theme']
        });
    }
}

// ==================== SCROLL PROGRESS ====================
class ScrollProgress {
    constructor() {
        this.bar = document.querySelector('.scroll-progress');
        if (!this.bar) return;

        this.update = throttle(() => {
            const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            const progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
            this.bar.style.transform = `scaleX(${progress / 100})`;
            this.bar.setAttribute('aria-valuenow', Math.round(progress));
        }, 16); // ~60fps

        window.addEventListener('scroll', this.update, { passive: true });
        this.update(); // Initial call
    }
}

// ==================== THEME TOGGLE ====================
class ThemeToggle {
    constructor() {
        this.toggle = document.querySelector('.theme-toggle');
        if (!this.toggle) return;

        this.html = document.documentElement;
        this.currentTheme = localStorage.getItem('theme') || 'light';

        this.init();
    }

    init() {
        // Theme is already set in head script to prevent flash
        this.toggle.addEventListener('click', () => this.switchTheme());

        // Update aria-pressed attribute
        this.updateAriaPressed();
    }

    switchTheme() {
        const newTheme = this.html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
        this.html.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        this.currentTheme = newTheme;
        this.updateAriaPressed();
    }

    updateAriaPressed() {
        const isDark = this.html.getAttribute('data-theme') === 'dark';
        this.toggle.setAttribute('aria-pressed', isDark);
    }
}

// ==================== NAVIGATION ====================
// ==================== NAVIGATION - ENHANCED ====================
class Navigation {
    constructor() {
        this.nav = document.querySelector('.nav');
        if (!this.nav) return;

        this.links = this.nav.querySelectorAll('.nav-link, .nav-link-btn');
        this.sections = document.querySelectorAll('section[id]');

        this.init();
    }

    init() {
        // Smooth scroll on click
        this.links.forEach(link => {
            link.addEventListener('click', (e) => {
                const href = link.getAttribute('href');

                // Only handle anchor links (starting with #)
                if (href && href.startsWith('#')) {
                    e.preventDefault();

                    const targetId = href.substring(1);
                    const target = document.getElementById(targetId);

                    if (target) {
                        // Get header height for offset
                        const header = document.querySelector('.header');
                        const headerHeight = header ? header.offsetHeight : 0;
                        const offset = 20; // Additional spacing

                        const targetPosition = target.offsetTop - headerHeight - offset;

                        window.scrollTo({
                            top: targetPosition,
                            behavior: 'smooth'
                        });

                        // Update URL without triggering scroll
                        history.pushState(null, null, href);

                        // Update active state immediately
                        this.setActiveLink(targetId);
                    }
                }
            });
        });

        // Active state on scroll with debounce
        let scrollTimeout;
        window.addEventListener('scroll', () => {
            clearTimeout(scrollTimeout);
            scrollTimeout = setTimeout(() => {
                this.updateActiveOnScroll();
            }, 50);
        }, { passive: true });

        // Set initial active state
        this.updateActiveOnScroll();
    }

    updateActiveOnScroll() {
        const scrollPosition = window.scrollY + window.innerHeight / 3;

        let currentSection = 'home';

        this.sections.forEach(section => {
            const sectionTop = section.offsetTop;
            const sectionHeight = section.offsetHeight;
            const sectionId = section.getAttribute('id');

            if (scrollPosition >= sectionTop && scrollPosition < sectionTop + sectionHeight) {
                currentSection = sectionId;
            }
        });

        this.setActiveLink(currentSection);
    }

    setActiveLink(sectionId) {
        this.links.forEach(link => {
            const href = link.getAttribute('href');

            if (href === `#${sectionId}`) {
                link.classList.add('active');
                link.setAttribute('aria-current', 'page');
            } else {
                link.classList.remove('active');
                link.removeAttribute('aria-current');
            }
        });
    }
}


// ==================== COUNTER ANIMATION ====================
class CounterAnimation {
    constructor() {
        this.counters = document.querySelectorAll('.stat-number');
        if (!this.counters.length) return;

        this.init();
    }

    init() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    this.animateCounter(entry.target);
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });

        this.counters.forEach(counter => observer.observe(counter));
    }

    animateCounter(element) {
        const target = parseInt(element.getAttribute('data-target')) || 0;
        const duration = CONFIG.COUNTER_DURATION;
        const startTime = performance.now();

        const update = (currentTime) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const easeOut = 1 - Math.pow(1 - progress, 4);
            const current = Math.floor(target * easeOut);

            element.textContent = current + '+';

            if (progress < 1) {
                requestAnimationFrame(update);
            } else {
                element.textContent = target + '+';
            }
        };

        requestAnimationFrame(update);
    }
}

// ==================== FORM VALIDATION & SUBMISSION ====================
class FormValidation {
    constructor() {
        this.form = document.querySelector('.contact-form');
        if (!this.form) return;

        this.init();
    }

    init() {
        this.form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (this.validate()) {
                await this.submitForm();
            }
        });

        const inputs = this.form.querySelectorAll('input, textarea, select');
        inputs.forEach(input => {
            input.addEventListener('blur', () => this.validateField(input));
            input.addEventListener('input', () => this.clearError(input));
        });
    }

    async submitForm() {
        const btn = this.form.querySelector('button[type="submit"]');
        const originalText = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<span>Sending...</span>';

        const formData = new FormData(this.form);
        const data = Object.fromEntries(formData.entries());

        try {
            const response = await fetch(this.form.action, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data)
            });

            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                const result = await response.json();
                if (response.ok) {
                    this.showAlert('success', result.message || 'Message sent successfully!');
                    this.form.reset();
                } else {
                    this.showAlert('error', result.error || 'Failed to send message. Please try again.');
                }
            } else {
                // Handle non-JSON response (e.g., Flask redirect with flash message)
                this.showAlert('success', 'Message sent successfully!');
                this.form.reset();
            }

        } catch (error) {
            console.error('Submission error:', error);
            this.showAlert('error', 'Network error. Please check your connection and try again.');
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalText;
        }
    }

    showAlert(type, message) {
        const container = this.form.closest('.section-content');
        if (!container) return;

        // Remove existing alerts
        const existingAlerts = container.querySelectorAll('.alert');
        existingAlerts.forEach(el => el.remove());

        const alertDiv = document.createElement('div');
        alertDiv.className = `alert alert-${type}`;
        alertDiv.setAttribute('role', 'alert');
        alertDiv.setAttribute('aria-live', 'polite');
        alertDiv.innerHTML = `
            <span>${message}</span>
            <button class="alert-close" type="button" aria-label="Close alert">&times;</button>
        `;

        container.insertBefore(alertDiv, container.firstChild);

        // Close button handler
        const closeBtn = alertDiv.querySelector('.alert-close');
        closeBtn.addEventListener('click', () => {
            alertDiv.style.opacity = '0';
            alertDiv.style.transform = 'translateY(-10px)';
            setTimeout(() => alertDiv.remove(), 300);
        });

        // Auto dismiss
        setTimeout(() => {
            if (alertDiv.parentNode) {
                alertDiv.style.opacity = '0';
                alertDiv.style.transform = 'translateY(-10px)';
                setTimeout(() => alertDiv.remove(), 300);
            }
        }, CONFIG.ALERT_DURATION);
    }

    validate() {
        const inputs = this.form.querySelectorAll('input[required], textarea[required], select[required]');
        let isValid = true;

        inputs.forEach(input => {
            if (!this.validateField(input)) {
                isValid = false;
            }
        });

        return isValid;
    }

    validateField(input) {
        this.clearError(input);

        if (!input.value.trim()) {
            this.showError(input, 'This field is required');
            return false;
        }

        if (input.type === 'email' && !this.isValidEmail(input.value)) {
            this.showError(input, 'Please enter a valid email address');
            return false;
        }

        if (input.tagName === 'SELECT' && input.value === '') {
            this.showError(input, 'Please select an option');
            return false;
        }

        if (input.name === 'message' && input.value.trim().length < 10) {
            this.showError(input, 'Message must be at least 10 characters');
            return false;
        }

        return true;
    }

    isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    showError(input, message) {
        input.style.borderColor = '#ef4444';
        input.setAttribute('aria-invalid', 'true');

        const group = input.closest('.form-group');
        if (group) {
            let error = group.querySelector('.form-error');
            if (!error) {
                error = document.createElement('span');
                error.className = 'form-error';
                error.style.display = 'block';
                error.style.color = '#ef4444';
                error.style.fontSize = '0.875rem';
                error.style.marginTop = '0.5rem';
                error.setAttribute('role', 'alert');
                group.appendChild(error);
            }
            error.textContent = message;
        }
    }

    clearError(input) {
        input.style.borderColor = '';
        input.removeAttribute('aria-invalid');

        const group = input.closest('.form-group');
        if (group) {
            const error = group.querySelector('.form-error');
            if (error) error.remove();
        }
    }
}

// ==================== FADE IN ANIMATION ====================
class FadeInAnimation {
    constructor() {
        this.elements = document.querySelectorAll('.card, .project-card, .timeline-item, .award-item');
        if (!this.elements.length) return;

        this.init();
    }

    init() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry, index) => {
                if (entry.isIntersecting) {
                    setTimeout(() => {
                        entry.target.style.opacity = '1';
                        entry.target.style.transform = 'translateY(0)';
                    }, index * 50);
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

        this.elements.forEach(el => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(20px)';
            el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
            observer.observe(el);
        });
    }
}

// ==================== ALERT HANDLER ====================
class AlertHandler {
    constructor() {
        this.alerts = document.querySelectorAll('.alert');
        if (!this.alerts.length) return;

        this.init();
    }

    init() {
        this.alerts.forEach(alert => {
            const closeBtn = alert.querySelector('.alert-close');
            if (closeBtn) {
                closeBtn.addEventListener('click', () => this.hideAlert(alert));
            }

            setTimeout(() => this.hideAlert(alert), CONFIG.ALERT_DURATION);
        });
    }

    hideAlert(alert) {
        if (!alert.parentNode) return;

        alert.style.opacity = '0';
        alert.style.transform = 'translateY(-10px)';
        setTimeout(() => {
            if (alert.parentNode) alert.remove();
        }, 300);
    }
}

// ==================== HASH NAVIGATION ====================
class HashNavigation {
    constructor() {
        if (!window.location.hash) return;

        setTimeout(() => {
            const target = document.querySelector(window.location.hash);
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }, 100);
    }
}

// ==================== INITIALIZE ====================
document.addEventListener('DOMContentLoaded', () => {
    new CustomCursor();
    new ScrollProgress();
    new ThemeToggle();
    new Navigation();
    new CounterAnimation();
    new FormValidation();
    new FadeInAnimation();
    new AlertHandler();
    new HashNavigation();
});

// ==================== PAGE LOAD ====================
window.addEventListener('load', () => {
    document.body.classList.add('loaded');
});

// ==================== PERFORMANCE OPTIMIZATION ====================
// Preload critical resources
if ('IntersectionObserver' in window) {
    // Use native lazy loading
    document.querySelectorAll('img[loading="lazy"]').forEach(img => {
        img.setAttribute('loading', 'lazy');
    });
}

// Console Signature
console.log('%c🚀 Abinaav K. Portfolio', 'font-size: 20px; font-weight: bold; background: linear-gradient(90deg, #000, #666); color: #fff; padding: 10px 20px; border-radius: 5px;');
console.log('%c💼 Systems Architect | IoT Engineer', 'font-size: 14px; color: #666; padding: 5px 0;');
console.log('%c⚡ Built with vanilla JS • No frameworks • Pure performance', 'font-size: 12px; color: #999;');
