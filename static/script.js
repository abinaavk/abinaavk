'use strict';

// ==================== CONFIGURATION ====================
const CONFIG = {
    SCROLL_THRESHOLD: 200,
    COUNTER_DURATION: 2000,
    ALERT_DURATION: 5000,
    DEBOUNCE_DELAY: 10,
    MAX_PARTICLES: 5000,
    RAIN_SPEED_MULTIPLIER: 0.6, // Slower, more atmospheric rain
    ANIMATION_SMOOTHNESS: 0.05 // Ultra fluid interpolation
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

// Smooth easing function
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

// ==================== CUSTOM CURSOR ====================
class CustomCursor {
    constructor() {
        if (isTouchDevice() && !window.matchMedia('(pointer: fine)').matches) return;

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
        const showCursor = () => {
            if (!this.isActive) {
                this.isActive = true;
                this.dot.style.display = 'block';
                this.outline.style.display = 'block';
                this.animate();
            }
        };

        window.addEventListener('mousemove', (e) => {
            showCursor();
            this.mouseX = e.clientX;
            this.mouseY = e.clientY;
        }, { passive: true });

        document.addEventListener('touchstart', () => {
            this.isActive = false;
            if (this.dot) this.dot.style.display = 'none';
            if (this.outline) this.outline.style.display = 'none';
        }, { passive: true });

        document.addEventListener('mousedown', () => {
            this.dot.classList.add('click');
            this.outline.classList.add('click');
        });

        document.addEventListener('mouseup', () => {
            this.dot.classList.remove('click');
            this.outline.classList.remove('click');
        });

        this.addHoverEffects();
    }

    animate() {
        if (!this.isActive) return;
        
        // Liquid trail logic - very soft follow
        this.dotX += (this.mouseX - this.dotX) * 0.1; 
        this.dotY += (this.mouseY - this.dotY) * 0.1;
        this.outlineX += (this.mouseX - this.outlineX) * 0.05;
        this.outlineY += (this.mouseY - this.outlineY) * 0.05;
        
        // Use left/top so CSS margin centering (-3px / -16px) handles offset correctly
        this.dot.style.left = this.dotX + 'px';
        this.dot.style.top = this.dotY + 'px';
        this.outline.style.left = this.outlineX + 'px';
        this.outline.style.top = this.outlineY + 'px';
        
        requestAnimationFrame(() => this.animate());
    }

    addHoverEffects() {
        const interactive = 'a, button, .card, .project-card, .award-item, .tag, .contact-method, input, textarea, select, .btn, .nav-link, .collaborator-item, .theme-toggle, .accordion-trigger';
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
}

// ==================== SCROLL PROGRESS ====================
class ScrollProgress {
    constructor() {
        this.bar = document.querySelector('.scroll-progress');
        if (!this.bar) return;
        this.currentProgress = 0;
        this.targetProgress = 0;
        this.update = throttle(() => {
            const scrollTop = window.scrollY;
            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            this.targetProgress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
        }, 16);
        window.addEventListener('scroll', this.update, { passive: true });
        this.animate();
    }
    animate() {
        // Smooth progress animation
        this.currentProgress += (this.targetProgress - this.currentProgress) * CONFIG.ANIMATION_SMOOTHNESS;
        this.bar.style.transform = `scaleX(${this.currentProgress / 100})`;
        this.bar.setAttribute('aria-valuenow', Math.round(this.currentProgress));
        requestAnimationFrame(() => this.animate());
    }
}

// ==================== THEME TOGGLE ====================
class ThemeToggle {
    constructor() {
        this.toggle = document.querySelector('.theme-toggle');
        if (!this.toggle) return;
        this.html = document.documentElement;
        this.init();
    }
    init() {
        this.toggle.addEventListener('click', () => {
            const newTheme = this.html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
            this.html.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
            this.updateAriaPressed();
        });
        this.updateAriaPressed();
    }
    updateAriaPressed() {
        this.toggle.setAttribute('aria-pressed', this.html.getAttribute('data-theme') === 'dark');
    }
}

// ==================== SCROLL TO TOP ====================
class ScrollToTop {
    constructor() {
        this.button = document.getElementById('scroll-to-top');
        if (!this.button) return;
        this.init();
    }
    init() {
        this.button.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
        const toggleVisibility = throttle(() => {
            if (window.scrollY > 300) this.button.classList.add('visible');
            else this.button.classList.remove('visible');
        }, 100);
        window.addEventListener('scroll', toggleVisibility, { passive: true });
    }
}

// ==================== NAVIGATION ====================
class Navigation {
    constructor() {
        this.nav = document.querySelector('.nav');
        if (!this.nav) return;
        this.links = this.nav.querySelectorAll('.nav-link, .nav-link-btn');
        this.sections = document.querySelectorAll('section[id]');
        if (this.sections.length === 0) return;
        this.init();
    }
    init() {
        this.links.forEach(link => {
            link.addEventListener('click', (e) => {
                const href = link.getAttribute('href');
                if (href && href.startsWith('#')) {
                    e.preventDefault();
                    const target = document.getElementById(href.substring(1));
                    if (target) {
                        const headerHeight = document.querySelector('.header')?.offsetHeight || 0;
                        window.scrollTo({ top: target.offsetTop - headerHeight - 20, behavior: 'smooth' });
                        history.pushState(null, null, href);
                        this.setActiveLink(href.substring(1));
                    }
                }
            });
        });
        window.addEventListener('scroll', throttle(() => this.updateActiveOnScroll(), 100), { passive: true });
        this.updateActiveOnScroll();
    }
    updateActiveOnScroll() {
        if (this.sections.length === 0) return;
        const scrollPosition = window.scrollY + window.innerHeight / 3;
        let currentSection = 'home';
        this.sections.forEach(section => {
            if (scrollPosition >= section.offsetTop && scrollPosition < section.offsetTop + section.offsetHeight) {
                currentSection = section.getAttribute('id');
            }
        });
        this.setActiveLink(currentSection);
    }
    setActiveLink(sectionId) {
        this.links.forEach(link => {
            if (link.getAttribute('href') === `#${sectionId}`) link.classList.add('active');
            else link.classList.remove('active');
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
    animateCounter(el) {
        const target = parseInt(el.getAttribute('data-target')) || 0;
        const duration = CONFIG.COUNTER_DURATION;
        const start = performance.now();
        const update = (now) => {
            const progress = Math.min((now - start) / duration, 1);
            const eased = easeOutCubic(progress);
            const value = Math.floor(target * eased);
            el.textContent = value + '+';
            if (progress < 1) requestAnimationFrame(update);
            else el.textContent = target + '+';
        };
        requestAnimationFrame(update);
    }
}

// ==================== FORM VALIDATION ====================
class FormValidation {
    constructor() {
        this.form = document.querySelector('.contact-form');
        if (!this.form) return;
        this.init();
    }
    init() {
        this.form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (this.validate()) await this.submitForm();
        });
    }
    async submitForm() {
        const btn = this.form.querySelector('button[type="submit"]');
        const originalText = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<span>Sending...</span>';
        
        try {
            // Convert FormData to JSON object for API endpoint
            const formData = new FormData(this.form);
            const data = Object.fromEntries(formData.entries());

            const response = await fetch('/api/contact', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (response.ok && result.success) {
                this.showAlert('success', 'Message Transmitted Successfully!');
                this.form.reset();
            } else {
                this.showAlert('error', result.error || 'Transmission Failed.');
            }
        } catch (e) {
            console.error(e);
            this.showAlert('error', 'Network Error. Please try again.');
        } finally {
            btn.disabled = false;
            btn.innerHTML = originalText;
        }
    }
    validate() {
        const inputs = this.form.querySelectorAll('input[required], textarea[required], select[required]');
        let valid = true;
        inputs.forEach(i => { if (!i.value.trim()) valid = false; });
        return valid;
    }
    showAlert(type, msg) {
        const div = document.createElement('div');
        div.className = `alert alert-${type}`;
        div.innerHTML = `<span>${msg}</span>`;
        this.form.prepend(div);
        setTimeout(() => div.remove(), CONFIG.ALERT_DURATION);
    }
}

// ==================== 3D TILT EFFECT ====================
class TiltEffect {
    constructor() {
        // Exclude .project-card (they are accordion items — tilt fights with accordion transitions)
        this.cards = document.querySelectorAll('.perk-card, .bio-card, .info-card');
        this.glareCache = new WeakMap();
        this.cardStates = new WeakMap();
        this.init();
    }
    init() {
        this.cards.forEach(card => {
            this.cardStates.set(card, {
                currentRotateX: 0,
                currentRotateY: 0,
                currentScale: 1,
                targetRotateX: 0,
                targetRotateY: 0,
                targetScale: 1
            });

            card.addEventListener('mousemove', (e) => {
                requestAnimationFrame(() => {
                    const rect = card.getBoundingClientRect();
                    const x = e.clientX - rect.left;
                    const y = e.clientY - rect.top;
                    const centerX = rect.width / 2;
                    const centerY = rect.height / 2;

                    const state = this.cardStates.get(card);
                    state.targetRotateX = ((y - centerY) / centerY) * -5; // Reduced max tilt for subtlety
                    state.targetRotateY = ((x - centerX) / centerX) * 5;
                    state.targetScale = 1.015; // Subtle scale

                    let glare = this.glareCache.get(card);
                    if (!glare) {
                        glare = document.createElement('div');
                        glare.classList.add('glare');
                        card.appendChild(glare);
                        this.glareCache.set(card, glare);
                    }
                    glare.style.background = `radial-gradient(circle at ${(x/rect.width)*100}% ${(y/rect.height)*100}%, rgba(255,255,255,0.15), transparent 50%)`;
                    glare.style.opacity = '1';
                    glare.style.transition = 'opacity 0.5s ease-out'; // Smoother glare fade
                });
            });

            card.addEventListener('mouseleave', () => {
                const state = this.cardStates.get(card);
                state.targetRotateX = 0;
                state.targetRotateY = 0;
                state.targetScale = 1;

                const glare = this.glareCache.get(card);
                if (glare) {
                    glare.style.opacity = '0';
                    // Ensure glare transition matches the smoother fade defined in mousemove
                    glare.style.transition = 'opacity 0.6s ease-out';
                }
            });

            this.animateCard(card);
        });
    }

    animateCard(card) {
        const state = this.cardStates.get(card);

        // Ultra smooth interpolation - reduced even further for "heavy" feel
        state.currentRotateX += (state.targetRotateX - state.currentRotateX) * 0.05;
        state.currentRotateY += (state.targetRotateY - state.currentRotateY) * 0.05;
        state.currentScale += (state.targetScale - state.currentScale) * 0.05;

        card.style.transform = `perspective(1000px) rotateX(${state.currentRotateX}deg) rotateY(${state.currentRotateY}deg) scale3d(${state.currentScale}, ${state.currentScale}, ${state.currentScale})`;
        card.style.transition = 'none';
        card.style.willChange = 'transform';

        requestAnimationFrame(() => this.animateCard(card));
    }
}

// ==================== MAGNETIC BUTTONS ====================
class MagneticButtons {
    constructor() {
        this.buttons = document.querySelectorAll('.btn, .nav-link-btn, .theme-toggle');
        this.buttonStates = new WeakMap();
        this.init();
    }
    init() {
        this.buttons.forEach(btn => {
            this.buttonStates.set(btn, { currentX: 0, currentY: 0, targetX: 0, targetY: 0 });

            btn.addEventListener('mousemove', (e) => {
                const rect = btn.getBoundingClientRect();
                const x = e.clientX - rect.left - rect.width / 2;
                const y = e.clientY - rect.top - rect.height / 2;
                const state = this.buttonStates.get(btn);
                state.targetX = x * 0.25;
                state.targetY = y * 0.25;
            });

            btn.addEventListener('mouseleave', () => {
                const state = this.buttonStates.get(btn);
                state.targetX = 0;
                state.targetY = 0;
            });

            this.animateButton(btn);
        });
    }

    animateButton(btn) {
        const state = this.buttonStates.get(btn);
        // Smooth magnetic effect
        state.currentX += (state.targetX - state.currentX) * 0.1;
        state.currentY += (state.targetY - state.currentY) * 0.1;
        btn.style.transform = `translate3d(${state.currentX}px, ${state.currentY}px, 0)`;
        btn.style.willChange = 'transform';
        requestAnimationFrame(() => this.animateButton(btn));
    }
}

// ==================== ACCORDION ====================
class Accordion {
    constructor() {
        this.triggers = document.querySelectorAll('.accordion-trigger');
        this.init();
    }
    init() {
        this.triggers.forEach(t => t.addEventListener('click', () => this.toggle(t)));
    }
    toggle(trigger) {
        const item = trigger.closest('.accordion-item');
        const isExpanded = trigger.getAttribute('aria-expanded') === 'true';
        // Close all others first
        document.querySelectorAll('.accordion-item.active').forEach(openItem => {
            if (openItem !== item) this.close(openItem);
        });
        if (isExpanded) this.close(item);
        else this.open(item);
    }
    open(item) {
        const trigger = item.querySelector('.accordion-trigger');
        const content = item.querySelector('.accordion-content');

        // Step 1: Remove [hidden] so element exists in the DOM at 0fr
        content.removeAttribute('hidden');
        content.style.transition = 'none';
        content.style.gridTemplateRows = '0fr';
        content.style.opacity = '0';

        // Step 2: Two rAF frames — ensures browser registers the 0fr start state
        // before we begin the transition. Without this, browser skips the animation.
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                content.style.transition =
                    'grid-template-rows 0.5s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.4s ease';
                content.style.gridTemplateRows = '1fr';
                content.style.opacity = '1';
                item.classList.add('active');
                trigger.setAttribute('aria-expanded', 'true');
            });
        });
    }
    close(item) {
        const trigger = item.querySelector('.accordion-trigger');
        const content = item.querySelector('.accordion-content');

        item.classList.remove('active');
        trigger.setAttribute('aria-expanded', 'false');

        content.style.transition =
            'grid-template-rows 0.4s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.3s ease';
        content.style.gridTemplateRows = '0fr';
        content.style.opacity = '0';

        const cleanup = () => {
            if (!item.classList.contains('active')) {
                content.setAttribute('hidden', '');
                // Reset inline styles so next open() starts clean
                content.style.transition = '';
                content.style.gridTemplateRows = '';
                content.style.opacity = '';
            }
        };
        content.addEventListener('transitionend', cleanup, { once: true });
        setTimeout(cleanup, 500); // Fallback if transitionend doesn't fire
    }
}

// ==================== REALISTIC RAIN EFFECT ====================
class RainEffect {
    constructor() {
        this.canvas = document.getElementById('rain-canvas');
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        this.drops = [];
        this.splashes = [];
        this.isVisible = true;
        this.animationId = null;
        this.init();
    }
    init() {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        this.resize();
        window.addEventListener('resize', debounce(() => this.resize(), 200));

        for (let i = 0; i < 85; i++) {
            this.drops.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                length: Math.random() * 16 + 10,
                speed: (Math.random() * 3.5 + 2.5) * CONFIG.RAIN_SPEED_MULTIPLIER,
                vx: (0.35 + (Math.random() - 0.5) * 0.12) * CONFIG.RAIN_SPEED_MULTIPLIER
            });
        }

        document.addEventListener('visibilitychange', () => {
            this.isVisible = !document.hidden;
            if (this.isVisible && !this.animationId) this.animate();
        });

        this.animate();
    }
    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }
    createSplash(x, y, color) {
        for (let i = 0; i < 2; i++) {
            this.splashes.push({
                x: x,
                y: y,
                vx: (Math.random() - 0.5) * 1.6 * CONFIG.RAIN_SPEED_MULTIPLIER,
                vy: (Math.random() - 1) * 2.2 * CONFIG.RAIN_SPEED_MULTIPLIER,
                life: 1,
                color: color
            });
        }
    }
    animate() {
        if (!this.isVisible) {
            this.animationId = null;
            return;
        }
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        
        // Calibrated Rain Colors
        // Light Mode: Slightly darker rain (0.15)
        // Dark Mode: Light Blue rain for better visibility
        const rainColor = isDark ? 'rgba(100, 200, 255, 0.6)' : 'rgba(0, 0, 0, 0.15)';
        const splashColor = isDark ? '100, 200, 255' : '0, 0, 0';

        this.ctx.lineWidth = 1.1; // Slightly thicker rain for visibility
        this.ctx.lineCap = 'round';
        this.ctx.strokeStyle = rainColor;

        this.drops.forEach(drop => {
            this.ctx.beginPath();
            this.ctx.moveTo(drop.x, drop.y);
            this.ctx.lineTo(drop.x + drop.vx * 2, drop.y + drop.length);
            this.ctx.stroke();

            drop.y += drop.speed;
            drop.x += drop.vx;

            if (drop.y > this.canvas.height) {
                if (Math.random() > 0.83) this.createSplash(drop.x, this.canvas.height, splashColor);
                drop.y = -drop.length;
                drop.x = Math.random() * this.canvas.width;
            }
        });

        for (let i = this.splashes.length - 1; i >= 0; i--) {
            const s = this.splashes[i];
            s.x += s.vx;
            s.y += s.vy;
            s.vy += 0.09 * CONFIG.RAIN_SPEED_MULTIPLIER;
            s.life -= 0.045;

            if (s.life <= 0) this.splashes.splice(i, 1);
            else {
                // Reduced max opacity multiplier to 0.4 (was 0.28 but with global opacity)
                // Actually, 0.28 * 0.15 ~= 0.04. So 0.4 is much stronger.
                // Let's go with 0.3 for a balanced splash.
                this.ctx.fillStyle = `rgba(${s.color}, ${s.life * 0.3})`;
                this.ctx.fillRect(s.x, s.y, 1.3, 1.3);
            }
        }
        this.animationId = requestAnimationFrame(() => this.animate());
    }
}

// ==================== SCROLL ANIMATIONS ====================
class ScrollAnimator {
    constructor() {
        this.observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const delay = entry.target.dataset.delay || 0;
                    setTimeout(() => {
                        entry.target.classList.add(entry.target.dataset.animation || 'animate-fade-up');
                        entry.target.style.opacity = '1';
                    }, delay);
                    this.observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
        this.applyAnimations();
    }
    applyAnimations() {
        const config = [
            { selector: '.section-title', animation: 'animate-fade-up' },
            { selector: '.section-description', animation: 'animate-fade-up', delay: 100 },
            { selector: '.perk-card', animation: 'animate-scale-in', stagger: 120 },
            { selector: '.card', animation: 'animate-scale-in', stagger: 100 },
            { selector: '.accordion-item', animation: 'animate-fade-up', stagger: 100 },
            { selector: '.project-card', animation: 'animate-fade-up', stagger: 150 },
            { selector: '.award-item', animation: 'animate-slide-right', stagger: 80 },
            { selector: '.timeline-item', animation: 'animate-fade-up', stagger: 150 },
            { selector: '.tag', animation: 'animate-scale-in', stagger: 40 },
            { selector: '.bio-card', animation: 'animate-fade-up' },
            { selector: '.bio-text', animation: 'animate-fade-in' },
            { selector: '.form-group', animation: 'animate-fade-up', stagger: 80 },
            { selector: '.contact-method', animation: 'animate-slide-right', stagger: 80 }
        ];
        config.forEach(({ selector, animation, delay, stagger }) => {
            document.querySelectorAll(selector).forEach((el, index) => {
                el.classList.add('animate-on-scroll');
                el.dataset.animation = animation;
                const totalDelay = (delay || 0) + (stagger ? (index % 10) * stagger : 0);
                if (totalDelay) el.dataset.delay = totalDelay;
                this.observer.observe(el);
            });
        });
    }
}

// ==================== ALERT HANDLER ====================
class AlertHandler {
    constructor() {
        this.alerts = document.querySelectorAll('.alert');
        this.init();
    }
    init() {
        this.alerts.forEach(alert => {
            alert.querySelector('.alert-close')?.addEventListener('click', () => alert.remove());
            setTimeout(() => alert.remove(), CONFIG.ALERT_DURATION);
        });
    }
}

// ==================== HASH NAVIGATION ====================
class HashNavigation {
    constructor() {
        if (window.location.hash) {
            setTimeout(() => {
                const target = document.querySelector(window.location.hash);
                if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 100);
        }
    }
}

// ==================== TOAST NOTIFICATIONS ====================
const Toast = {
    container: null,
    init() {
        this.container = document.getElementById('toast-container');
    },
    show(message, icon = '✓', duration = 2800) {
        if (!this.container) return;
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
        this.container.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('removing');
            toast.addEventListener('animationend', () => toast.remove(), { once: true });
        }, duration);
    }
};

// ==================== COPY TO CLIPBOARD ====================
class CopyEmail {
    constructor() {
        this.init();
    }
    init() {
        document.querySelectorAll('[data-copy]').forEach(el => {
            el.addEventListener('click', (e) => {
                const text = el.getAttribute('data-copy');
                if (!text) return;
                e.preventDefault();
                navigator.clipboard.writeText(text).then(() => {
                    Toast.show('Email copied to clipboard!', '📋');
                }).catch(() => {
                    // Fallback for browsers without clipboard API
                    window.location.href = `mailto:${text}`;
                });
            });
        });
    }
}

// ==================== TYPEWRITER EFFECT ====================
class TypewriterEffect {
    constructor() {
        this.el = document.getElementById('typewriter-text');
        if (!this.el) return;
        this.phrases = [
            'Systems Architect',
            'IoT Engineer',
            'Python Developer',
            'Problem Solver',
            'Maker & Tinkerer',
            'Open Source Fan',
        ];
        this.phraseIdx = 0;
        this.charIdx = 0;
        this.deleting = false;
        this.paused = false;
        // Start after page load settles
        setTimeout(() => this.tick(), 800);
    }
    tick() {
        const phrase = this.phrases[this.phraseIdx];
        if (this.paused) {
            this.paused = false;
            setTimeout(() => this.tick(), 1800);
            return;
        }
        if (!this.deleting) {
            this.charIdx++;
            this.el.textContent = phrase.slice(0, this.charIdx);
            if (this.charIdx === phrase.length) {
                this.paused = true;
                this.deleting = true;
                this.tick();
                return;
            }
            setTimeout(() => this.tick(), 75);
        } else {
            this.charIdx--;
            this.el.textContent = phrase.slice(0, this.charIdx);
            if (this.charIdx === 0) {
                this.deleting = false;
                this.phraseIdx = (this.phraseIdx + 1) % this.phrases.length;
            }
            setTimeout(() => this.tick(), 35);
        }
    }
}

// ==================== CHENNAI CLOCK ====================
class ChennaiClock {
    constructor() {
        this.el = document.getElementById('chennai-clock');
        if (!this.el) return;
        this.update();
        setInterval(() => this.update(), 1000);
    }
    update() {
        const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        const h = now.getHours();
        const m = String(now.getMinutes()).padStart(2, '0');
        const ampm = h >= 12 ? 'PM' : 'AM';
        const h12 = ((h % 12) || 12);
        this.el.textContent = `🇮🇳 ${h12}:${m} ${ampm} in Chennai`;
    }
}

// ==================== COMMAND PALETTE ====================
class CommandPalette {
    constructor() {
        this.overlay = document.getElementById('cmd-overlay');
        this.input   = document.getElementById('cmd-input');
        this.results = document.getElementById('cmd-results');
        this.triggerBtn = document.getElementById('cmd-trigger-btn');
        if (!this.overlay) return;
        this.selectedIdx = 0;
        this.filtered = [];
        this.commands = this._buildCommands();
        this.init();
    }
    _buildCommands() {
        const go = (id) => {
            const el = document.getElementById(id);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
        return [
            { label: 'Go to Home',        icon: '🏠', cat: 'Navigate',    action: () => go('home') },
            { label: 'Go to Academic',    icon: '🎓', cat: 'Navigate',    action: () => go('academic') },
            { label: 'Go to Projects',    icon: '💻', cat: 'Navigate',    action: () => go('projects') },
            { label: 'Go to About',       icon: '👤', cat: 'Navigate',    action: () => go('about') },
            { label: 'Go to Contact',     icon: '📬', cat: 'Navigate',    action: () => go('contact') },
            { label: 'Open GitHub',       icon: '⚡', cat: 'Social',      action: () => window.open('https://github.com/Abinaav-K876', '_blank') },
            { label: 'Open Instagram',    icon: '📸', cat: 'Social',      action: () => window.open('https://instagram.com/abinaavk', '_blank') },
            { label: 'Copy Email',        icon: '📧', cat: 'Social',      action: () => navigator.clipboard.writeText('gaiake.abinaav@gmail.com').then(() => Toast.show('Email copied!', '📋')) },
            { label: 'Toggle Dark / Light Mode', icon: '🌙', cat: 'Settings', action: () => document.querySelector('.theme-toggle')?.click() },
            { label: 'Scroll to Top',     icon: '↑',  cat: 'Settings',   action: () => window.scrollTo({ top: 0, behavior: 'smooth' }) },
            { label: 'View GAIA Sentinel',icon: '🌿', cat: 'Projects',    action: () => window.open('https://gaiasentinel.online', '_blank') },
        ];
    }
    init() {
        // Open: Ctrl+K / Cmd+K
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                this.isOpen() ? this.close() : this.open();
            }
            if (e.key === 'Escape' && this.isOpen()) this.close();
        });
        // Trigger button
        this.triggerBtn?.addEventListener('click', () => this.open());
        // Click outside
        this.overlay.addEventListener('click', (e) => {
            if (e.target === this.overlay) this.close();
        });
        // Search
        this.input.addEventListener('input', () => this.filter());
        // Keyboard navigation
        this.input.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); this.move(1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); this.move(-1); }
            else if (e.key === 'Enter') { e.preventDefault(); this.execute(); }
        });
    }
    isOpen() {
        return this.overlay.classList.contains('open');
    }
    open() {
        this.overlay.setAttribute('aria-hidden', 'false');
        this.overlay.classList.add('open');
        this.input.value = '';
        this.filter();
        setTimeout(() => this.input.focus(), 50);
    }
    close() {
        this.overlay.setAttribute('aria-hidden', 'true');
        this.overlay.classList.remove('open');
    }
    filter() {
        const q = this.input.value.toLowerCase().trim();
        this.filtered = q
            ? this.commands.filter(c => c.label.toLowerCase().includes(q) || c.cat.toLowerCase().includes(q))
            : [...this.commands];
        this.selectedIdx = 0;
        this.render();
    }
    move(dir) {
        this.selectedIdx = Math.max(0, Math.min(this.selectedIdx + dir, this.filtered.length - 1));
        this.render();
    }
    execute() {
        const cmd = this.filtered[this.selectedIdx];
        if (cmd) { this.close(); cmd.action(); }
    }
    render() {
        if (!this.filtered.length) {
            this.results.innerHTML = '<div class="cmd-empty">No commands found</div>';
            return;
        }
        // Group by category
        const groups = {};
        this.filtered.forEach((cmd, i) => {
            (groups[cmd.cat] = groups[cmd.cat] || []).push({ ...cmd, i });
        });
        this.results.innerHTML = Object.entries(groups).map(([cat, cmds]) => `
            <div class="cmd-group">
                <div class="cmd-group-label">${cat}</div>
                ${cmds.map(cmd => `
                    <div class="cmd-item ${cmd.i === this.selectedIdx ? 'selected' : ''}" data-i="${cmd.i}" role="option">
                        <span class="cmd-icon">${cmd.icon}</span>
                        <span class="cmd-label">${cmd.label}</span>
                    </div>
                `).join('')}
            </div>
        `).join('');
        // Click handlers
        this.results.querySelectorAll('.cmd-item').forEach(el => {
            el.addEventListener('click', () => {
                const i = parseInt(el.dataset.i);
                const cmd = this.filtered[i];
                if (cmd) { this.close(); cmd.action(); }
            });
            el.addEventListener('mouseenter', () => {
                this.selectedIdx = parseInt(el.dataset.i);
                this.render();
            });
        });
        // Keep selected in view
        const sel = this.results.querySelector('.selected');
        if (sel) sel.scrollIntoView({ block: 'nearest' });
    }
}

// ==================== KONAMI CODE EASTER EGG ====================
class KonamiCode {
    constructor() {
        this.overlay  = document.getElementById('terminal-overlay');
        this.body     = document.getElementById('terminal-body');
        this.closeBtn = document.getElementById('terminal-close');
        if (!this.overlay) return;
        this.sequence = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
        this.progress = 0;
        this.init();
    }
    init() {
        document.addEventListener('keydown', (e) => {
            if (this.overlay.classList.contains('open')) {
                this.close(); return;
            }
            if (e.key === this.sequence[this.progress]) {
                this.progress++;
                if (this.progress === this.sequence.length) {
                    this.progress = 0;
                    this.open();
                }
            } else {
                this.progress = e.key === this.sequence[0] ? 1 : 0;
            }
        });
        this.closeBtn?.addEventListener('click', () => this.close());
        this.overlay.addEventListener('click', (e) => {
            if (e.target === this.overlay) this.close();
        });
    }
    open() {
        this.overlay.setAttribute('aria-hidden', 'false');
        this.overlay.classList.add('open');
        this.body.innerHTML = '';
        this.typeLines([
            { text: '$ whoami',                                   cls: 'prompt', delay: 0 },
            { text: 'abinaav — student, builder, tinkerer.',       cls: 'output', delay: 300 },
            { text: '',                                            cls: 'blank',  delay: 500 },
            { text: '$ cat /etc/skills',                          cls: 'prompt', delay: 600 },
            { text: 'Python · Flask · ESP32 · PostgreSQL · IoT',   cls: 'accent', delay: 900 },
            { text: 'JavaScript · Linux · Nginx · WebSockets',     cls: 'accent', delay: 1100 },
            { text: '',                                            cls: 'blank',  delay: 1200 },
            { text: '$ echo $CURRENT_STATUS',                     cls: 'prompt', delay: 1300 },
            { text: 'Building things that matter. Available for collaboration.',  cls: 'output', delay: 1600 },
            { text: '',                                            cls: 'blank',  delay: 1700 },
            { text: '$ cat .fun_facts',                           cls: 'prompt', delay: 1800 },
            { text: '→ Dismantled my first RC car at age 8.',      cls: 'output', delay: 2100 },
            { text: '→ GAIA Sentinel monitors air 24/7, 99.7% uptime.', cls: 'output', delay: 2300 },
            { text: '→ Best ideas come at 3 AM. True story.',      cls: 'output', delay: 2500 },
            { text: '',                                            cls: 'blank',  delay: 2700 },
            { text: '# You found the Easter Egg. 🎉',             cls: 'warn',   delay: 2900 },
        ]);
    }
    typeLines(lines) {
        lines.forEach(({ text, cls, delay }) => {
            setTimeout(() => {
                const line = document.createElement('span');
                line.className = `terminal-line ${cls}`;
                line.textContent = text || ' ';
                this.body.appendChild(line);
                this.body.scrollTop = this.body.scrollHeight;
            }, delay);
        });
    }
    close() {
        this.overlay.setAttribute('aria-hidden', 'true');
        this.overlay.classList.remove('open');
    }
}

// ==================== HAMBURGER MENU ====================
class HamburgerMenu {
    constructor() {
        this.btn = document.getElementById('hamburger-btn');
        this.nav = document.getElementById('mobile-nav');
        if (!this.btn || !this.nav) return;
        this.isOpen = false;
        this.init();
    }
    init() {
        this.btn.addEventListener('click', () => this.toggle());
        // Close on nav link click
        this.nav.querySelectorAll('.mobile-nav-link').forEach(link => {
            link.addEventListener('click', () => this.close());
        });
        // Close on outside click
        document.addEventListener('click', (e) => {
            if (this.isOpen && !this.btn.contains(e.target) && !this.nav.contains(e.target)) {
                this.close();
            }
        });
    }
    toggle() {
        this.isOpen ? this.close() : this.open();
    }
    open() {
        this.isOpen = true;
        this.btn.classList.add('open');
        this.btn.setAttribute('aria-expanded', 'true');
        this.nav.classList.add('open');
        this.nav.removeAttribute('aria-hidden');
    }
    close() {
        this.isOpen = false;
        this.btn.classList.remove('open');
        this.btn.setAttribute('aria-expanded', 'false');
        this.nav.classList.remove('open');
        this.nav.setAttribute('aria-hidden', 'true');
    }
}

// ==================== PAGE LOADER ====================
class PageLoader {
    constructor() {
        this.loader = document.getElementById('page-loader');
    }
    hide() {
        if (!this.loader) return;
        this.loader.classList.add('hidden');
    }
}

// ==================== INITIALIZE ====================
document.addEventListener('DOMContentLoaded', () => {
    Toast.init();
    new CustomCursor();
    new ScrollToTop();
    new ScrollProgress();
    new ThemeToggle();
    new Navigation();
    new CounterAnimation();
    new FormValidation();
    new ScrollAnimator();
    new AlertHandler();
    new HashNavigation();
    new TiltEffect();
    new MagneticButtons();
    new Accordion();
    new RainEffect();
    new HamburgerMenu();
    new TypewriterEffect();
    new ChennaiClock();
    new CommandPalette();
    new KonamiCode();
    new CopyEmail();
});

// ==================== PAGE LOAD ====================
window.addEventListener('load', () => {
    document.body.classList.add('loaded');
    const loader = new PageLoader();
    // Small delay so the page renders before hiding loader
    setTimeout(() => loader.hide(), 200);
});

// ==================== PERFORMANCE OPTIMIZATION ====================
if ('IntersectionObserver' in window) {
    document.querySelectorAll('img[loading="lazy"]').forEach(img => img.setAttribute('loading', 'lazy'));
}
