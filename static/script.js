'use strict';

// ==================== CONFIGURATION ====================
const CONFIG = {
    SCROLL_THRESHOLD: 200,
    COUNTER_DURATION: 2000,
    ALERT_DURATION: 5000,
    DEBOUNCE_DELAY: 15,
    MAX_PARTICLES: 250,
    RAIN_SPEED_MULTIPLIER: 0.55, // Slower, more atmospheric rain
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

// Smooth easing functions
const easeOutCubic  = (t) => 1 - Math.pow(1 - t, 3);
const easeOutQuint  = (t) => 1 - Math.pow(1 - t, 5); // Instant response, very smooth decel
const easeInOutCubic = (t) => t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2;

// Active scroll animation ID for cancellation
let _scrollRafId = null;

// Custom RAF-based smooth scroll — bypasses browser scroll-behavior entirely
function smoothScrollTo(targetY, duration = 950, easing = easeOutQuint) {
    // Cancel any in-progress scroll animation
    if (_scrollRafId) { cancelAnimationFrame(_scrollRafId); _scrollRafId = null; }

    const scroller = document.documentElement;
    const startY = window.scrollY;
    const diff = targetY - startY;
    if (Math.abs(diff) < 1) return;

    const startTime = performance.now();
    const step = (now) => {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = easing(progress);
        scroller.scrollTop = startY + diff * eased;
        if (progress < 1) {
            _scrollRafId = requestAnimationFrame(step);
        } else {
            scroller.scrollTop = targetY;
            _scrollRafId = null;
        }
    };
    _scrollRafId = requestAnimationFrame(step);
}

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
        this.isAnimating = false;
        this.update = throttle(() => {
            const scrollTop = window.scrollY;
            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            this.targetProgress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
            this.startAnimate();
        }, 16);
        window.addEventListener('scroll', this.update, { passive: true });
    }
    animate() {
        const diff = this.targetProgress - this.currentProgress;
        this.currentProgress += diff * 0.1;
        this.bar.style.transform = `scaleX(${this.currentProgress / 100})`;
        this.bar.setAttribute('aria-valuenow', Math.round(this.currentProgress));
        if (Math.abs(diff) > 0.05) {
            requestAnimationFrame(() => this.animate());
        } else {
            this.currentProgress = this.targetProgress;
            this.bar.style.transform = `scaleX(${this.currentProgress / 100})`;
            this.isAnimating = false;
        }
    }
    startAnimate() {
        if (!this.isAnimating) {
            this.isAnimating = true;
            requestAnimationFrame(() => this.animate());
        }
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
        this.button.addEventListener('click', () => smoothScrollTo(0));
        // Cancel programmatic scroll if user touches the wheel/trackpad
        window.addEventListener('wheel', () => {
            if (_scrollRafId) { cancelAnimationFrame(_scrollRafId); _scrollRafId = null; }
        }, { passive: true });
        window.addEventListener('touchstart', () => {
            if (_scrollRafId) { cancelAnimationFrame(_scrollRafId); _scrollRafId = null; }
        }, { passive: true });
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
                        smoothScrollTo(target.offsetTop - headerHeight - 20);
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
        let firstEmpty = null;
        
        inputs.forEach(i => { 
            if (!i.value.trim()) {
                valid = false;
                if (!firstEmpty) firstEmpty = i;
                i.classList.add('invalid-shake');
                setTimeout(() => i.classList.remove('invalid-shake'), 500);
            }
        });

        if (!valid) {
            Toast.show('Please complete all required fields.', '❕', 3000);
            if (firstEmpty) firstEmpty.focus();
        }
        return valid;
    }
    showAlert(type, msg) {
        // Now using the unified Toast system for all form feedback
        const icon = type === 'success' ? '✓' : '✕';
        Toast.show(msg, icon, 4000);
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
                targetScale: 1,
                isHovered: false,
                isAnimating: false
            });

            card.addEventListener('mousemove', (e) => {
                const rect = card.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                const centerX = rect.width / 2;
                const centerY = rect.height / 2;
                const state = this.cardStates.get(card);
                state.isHovered = true;
                state.targetRotateX = ((y - centerY) / centerY) * -5;
                state.targetRotateY = ((x - centerX) / centerX) * 5;
                state.targetScale = 1.015;

                let glare = this.glareCache.get(card);
                if (!glare) {
                    glare = document.createElement('div');
                    glare.classList.add('glare');
                    card.appendChild(glare);
                    this.glareCache.set(card, glare);
                }
                glare.style.background = `radial-gradient(circle at ${(x/rect.width)*100}% ${(y/rect.height)*100}%, rgba(255,255,255,0.15), transparent 50%)`;
                glare.style.opacity = '1';
                glare.style.transition = 'opacity 0.5s ease-out';

                if (!state.isAnimating) this.animateCard(card);
            });

            card.addEventListener('mouseleave', () => {
                const state = this.cardStates.get(card);
                state.isHovered = false;
                state.targetRotateX = 0;
                state.targetRotateY = 0;
                state.targetScale = 1;

                const glare = this.glareCache.get(card);
                if (glare) {
                    glare.style.opacity = '0';
                    glare.style.transition = 'opacity 0.6s ease-out';
                }

                if (!state.isAnimating) this.animateCard(card);
            });
        });
    }

    animateCard(card) {
        const state = this.cardStates.get(card);
        state.isAnimating = true;

        state.currentRotateX += (state.targetRotateX - state.currentRotateX) * 0.08;
        state.currentRotateY += (state.targetRotateY - state.currentRotateY) * 0.08;
        state.currentScale += (state.targetScale - state.currentScale) * 0.08;

        card.style.transform = `perspective(1000px) rotateX(${state.currentRotateX}deg) rotateY(${state.currentRotateY}deg) scale3d(${state.currentScale}, ${state.currentScale}, ${state.currentScale})`;
        card.style.willChange = 'transform';

        const atRest = (
            Math.abs(state.targetRotateX - state.currentRotateX) < 0.01 &&
            Math.abs(state.targetRotateY - state.currentRotateY) < 0.01 &&
            Math.abs(state.targetScale - state.currentScale) < 0.0001
        );

        if (!atRest || state.isHovered) {
            requestAnimationFrame(() => this.animateCard(card));
        } else {
            // Snap to rest and stop loop
            card.style.transform = `perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)`;
            card.style.willChange = 'auto';
            state.isAnimating = false;
        }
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
            this.buttonStates.set(btn, { currentX: 0, currentY: 0, targetX: 0, targetY: 0, isHovered: false, isAnimating: false });

            btn.addEventListener('mousemove', (e) => {
                const rect = btn.getBoundingClientRect();
                const x = e.clientX - rect.left - rect.width / 2;
                const y = e.clientY - rect.top - rect.height / 2;
                const state = this.buttonStates.get(btn);
                state.isHovered = true;
                state.targetX = x * 0.25;
                state.targetY = y * 0.25;
                if (!state.isAnimating) this.animateButton(btn);
            });

            btn.addEventListener('mouseleave', () => {
                const state = this.buttonStates.get(btn);
                state.isHovered = false;
                state.targetX = 0;
                state.targetY = 0;
                if (!state.isAnimating) this.animateButton(btn);
            });
        });
    }

    animateButton(btn) {
        const state = this.buttonStates.get(btn);
        state.isAnimating = true;
        state.currentX += (state.targetX - state.currentX) * 0.12;
        state.currentY += (state.targetY - state.currentY) * 0.12;
        btn.style.transform = `translate3d(${state.currentX}px, ${state.currentY}px, 0)`;

        const atRest = (
            Math.abs(state.targetX - state.currentX) < 0.05 &&
            Math.abs(state.targetY - state.currentY) < 0.05
        );

        if (!atRest || state.isHovered) {
            requestAnimationFrame(() => this.animateButton(btn));
        } else {
            btn.style.transform = 'translate3d(0,0,0)';
            btn.style.willChange = 'auto';
            state.isAnimating = false;
        }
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
                    'grid-template-rows 0.75s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.6s ease';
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
            'grid-template-rows 0.65s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.5s ease';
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
        setTimeout(cleanup, 750); // Fallback if transitionend doesn't fire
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

        for (let i = 0; i < 40; i++) {
            this.drops.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                length: Math.random() * 8 + 4,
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
        const rainColor = isDark ? 'rgba(100, 200, 255, 0.3)' : 'rgba(0, 0, 0, 0.08)';
        const splashColor = isDark ? '100, 200, 255' : '0, 0, 0';

        this.ctx.lineWidth = 0.7; // Very thin rain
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
                if (Math.random() > 0.98) this.createSplash(drop.x, this.canvas.height, splashColor);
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
                if (target) smoothScrollTo(target.offsetTop);
            }, 100);
        }
    }
}

// ==================== TOAST NOTIFICATIONS ====================
const Toast = {
    container: null,
    activeToasts: new Set(),
    init() {
        this.container = document.getElementById('toast-container');
    },
    show(message, icon = '✓', duration = 2800) {
        if (!this.container) return;
        
        // Prevent duplicate toasts for the same message within a short period
        if (this.activeToasts.has(message)) return;
        this.activeToasts.add(message);
        
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
        this.container.appendChild(toast);
        
        const cleanup = () => {
            this.activeToasts.delete(message);
            toast.remove();
        };

        setTimeout(() => {
            toast.classList.add('removing');
            toast.addEventListener('animationend', cleanup, { once: true });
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
                
                e.preventDefault(); // Always prevent redirection

                const handleCopySuccess = () => {
                    Toast.show('Email copied to clipboard!', '📋');
                };

                const handleCopyError = () => {
                    Toast.show('Failed to copy. Please select manually.', '✕');
                };

                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(text)
                        .then(handleCopySuccess)
                        .catch(handleCopyError);
                } else {
                    // Fallback for non-secure contexts
                    try {
                        const textArea = document.createElement("textarea");
                        textArea.value = text;
                        textArea.style.position = "fixed";
                        textArea.style.left = "-9999px";
                        textArea.style.top = "0";
                        document.body.appendChild(textArea);
                        textArea.focus();
                        textArea.select();
                        const successful = document.execCommand('copy');
                        document.body.removeChild(textArea);
                        if (successful) handleCopySuccess();
                        else handleCopyError();
                    } catch (err) {
                        handleCopyError();
                    }
                }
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
    // Critical interactive features — init immediately
    Toast.init();
    new CustomCursor();
    new ScrollToTop();
    new ScrollProgress();
    new ThemeToggle();
    new Navigation();
    new HamburgerMenu();
    new Accordion();
    new AlertHandler();
    new HashNavigation();
    new CopyEmail();

    // Deferred features — init after first paint settles (INP fix)
    requestIdleCallback ? requestIdleCallback(initDeferred) : setTimeout(initDeferred, 200);
});

function initDeferred() {
    new CounterAnimation();
    new FormValidation();
    new ScrollAnimator();
    new TiltEffect();
    new MagneticButtons();
    new TypewriterEffect();
    new ChennaiClock();
}

// ==================== RAIN EFFECT (deferred until after page load for FCP/LCP) ====================
// ==================== PAGE LOAD ====================
window.addEventListener('load', () => {
    document.body.classList.add('loaded');
    const loader = new PageLoader();
    // Tiny delay so first paint is flushed, then snap the loader away
    setTimeout(() => loader.hide(), 80);
    // Rain starts after full load — avoids blocking FCP/LCP
    setTimeout(() => new RainEffect(), 300);
});

// ==================== PERFORMANCE OPTIMIZATION ====================
if ('IntersectionObserver' in window) {
    document.querySelectorAll('img[loading="lazy"]').forEach(img => img.setAttribute('loading', 'lazy'));
}
