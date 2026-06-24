document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('contactForm');
    const fields = {
        name: document.getElementById('name'),
        email: document.getElementById('email'),
        subject: document.getElementById('subject'),
        message: document.getElementById('message'),
        captcha: document.getElementById('captchaInput')
    };
    const errors = {
        name: document.getElementById('nameError'),
        email: document.getElementById('emailError'),
        subject: document.getElementById('subjectError'),
        message: document.getElementById('messageError'),
        captcha: document.getElementById('captchaError')
    };
    const submitBtn = document.getElementById('submitBtn');
    const btnSpinner = document.getElementById('btnSpinner');
    const btnText = document.getElementById('btnText');
    const captchaQuestion = document.getElementById('captchaQuestion');
    
    let captchaId = '';

    // Fetch CAPTCHA question from backend
    async function loadCaptcha() {
        try {
            const res = await fetch('/api/captcha');
            const data = await res.json();
            captchaQuestion.textContent = data.question;
            captchaId = data.id;
            fields.captcha.value = '';
        } catch (err) {
            showToast('Failed to load security CAPTCHA.', 'error');
        }
    }

    // Validation Rules
    const validators = {
        name: (val) => val.trim().length >= 3,
        email: (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim()),
        subject: (val) => val.trim().length > 0,
        message: (val) => val.trim().length >= 10 && val.trim().length <= 200,
        captcha: (val) => val.trim().length > 0
    };

    function validateField(fieldName) {
        const isValid = validators[fieldName](fields[fieldName].value);
        errors[fieldName].style.display = isValid ? 'none' : 'block';
        return isValid;
    }

    // Attach real-time input listeners
    Object.keys(fields).forEach(key => {
        fields[key].addEventListener('input', () => {
            validateField(key);
            checkFormValidity();
        });
    });

    function checkFormValidity() {
        const allValid = Object.keys(fields).every(key => validators[key](fields[key].value));
        submitBtn.disabled = !allValid;
    }

    function showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        toast.className = `toast show ${type}`;
        toast.textContent = message;
        setTimeout(() => toast.classList.remove('show'), 4000);
    }

    // Initial setup
    loadCaptcha();
    submitBtn.disabled = true;

    // Handle form submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        // Final sanity check
        const isFormValid = Object.keys(fields).every(key => validateField(key));
        if (!isFormValid) return;

        // Honeypot detection
        if (document.getElementById('website').value !== '') {
            showToast('Spam detected!', 'error');
            return;
        }

        // Set Loading State
        submitBtn.disabled = true;
        btnSpinner.style.display = 'block';
        btnText.textContent = 'Sending...';

        const payload = {
            name: fields.name.value,
            email: fields.email.value,
            subject: fields.subject.value,
            message: fields.message.value,
            captchaId: captchaId,
            captchaAnswer: parseInt(fields.captcha.value, 10)
        };

        try {
            const response = await fetch('/api/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await response.json();

            if (response.ok) {
                showToast(result.message, 'success');
                form.reset();
                submitBtn.disabled = true;
            } else {
                showToast(result.message || 'Submission failed.', 'error');
                if (result.invalidCaptcha) {
                    errors.captcha.style.display = 'block';
                }
            }
        } catch (error) {
            showToast('Network error occurred. Please try again.', 'error');
        } finally {
            // Reset Loading State
            btnSpinner.style.display = 'none';
            btnText.textContent = 'Send Message';
            loadCaptcha(); // Always refresh CAPTCHA challenge
        }
    });
});
