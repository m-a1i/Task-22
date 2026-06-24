const express = require('express');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware configuration
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Basic rate limiter to prevent spam attacks (Max 5 requests per 15 minutes per IP)
const submissionLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, 
    max: 5, 
    message: { message: 'Too many submissions from this IP. Please try again later.' },
    standardHeaders: true,
    legacyHeaders: false,
});

// Volatile in-memory captcha register storage
const captchaStore = new Map();

// Generate dynamic mathematical CAPTCHA values
app.get('/api/captcha', (req, res) => {
    const num1 = Math.floor(Math.random() * 10) + 1;
    const num2 = Math.floor(Math.random() * 10) + 1;
    const answer = num1 + num2;
    const id = crypto.randomUUID();

    // Persist session-free captcha answers for 5 minutes maximum
    captchaStore.set(id, answer);
    setTimeout(() => captchaStore.delete(id), 5 * 60 * 1000);

    res.json({ id, question: `What is ${num1} + ${num2}?` });
});

// Secure API endpoint processor
app.post('/api/submit', submissionLimiter, (req, res) => {
    const { name, email, subject, message, captchaId, captchaAnswer, website } = req.body;

    // 1. Honeypot check
    if (website) {
        return res.status(400).json({ message: 'Bot tracking triggered.' });
    }

    // 2. Validate CAPTCHA
    const validAnswer = captchaStore.get(captchaId);
    if (validAnswer === undefined || parseInt(captchaAnswer, 10) !== validAnswer) {
        return res.status(400).json({ message: 'Security validation failed.', invalidCaptcha: true });
    }
    captchaStore.delete(captchaId); // Invalidate token immediately after single use

    // 3. Input Sanitization & Server-side Validation
    const sanitize = (str) => typeof str === 'string' ? str.replace(/[&<>"']/g, '').trim() : '';
    
    const cleanName = sanitize(name);
    const cleanEmail = sanitize(email);
    const cleanSubject = sanitize(subject);
    const cleanMessage = sanitize(message);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (cleanName.length < 3) {
        return res.status(400).json({ message: 'Invalid field data: Name must be >= 3 characters.' });
    }
    if (!emailRegex.test(cleanEmail)) {
        return res.status(400).json({ message: 'Invalid field data: Email pattern failed validation.' });
    }
    if (!cleanSubject) {
        return res.status(400).json({ message: 'Invalid field data: Subject missing.' });
    }
    if (cleanMessage.length < 10 || cleanMessage.length > 200) {
        return res.status(400).json({ message: 'Invalid field data: Message constraint exception.' });
    }

    // 4. Core System Logs / Database Actions Simulator
    console.log(`[SECURE SUBMISSION] IP: ${req.ip}`);
    console.log(`From: ${cleanName} <${cleanEmail}> | Subject: ${cleanSubject}`);
    console.log(`Message payload: ${cleanMessage}\n---`);

    // Success response
    return res.status(200).json({ message: 'Form message submitted securely!' });
});

app.listen(PORT, () => {
    console.log(`Secure Server listening perfectly on port ${PORT}`);
});
