// server.js
const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');
const bodyParser = require('body-parser');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Debug logging removed to avoid leaking environment configuration

// Middleware
app.disable('x-powered-by');

// Security headers via helmet (CSP handled in HTML; disable here to avoid conflict)
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
}));

// Enforce HSTS in production (assumes HTTPS at the edge)
app.use(helmet.hsts({
    maxAge: 15552000, // 180 days in seconds
    includeSubDomains: true,
    preload: false,
}));

// CORS allowlist
const corsAllowlist = [
    'https://www.ochfl.in',
    'https://ochfl.in',
    'http://localhost:3000',
    'http://localhost:5173',
];
app.use(cors({
    origin: function (origin, callback) {
        if (!origin) return callback(null, true); // allow non-browser clients
        if (corsAllowlist.includes(origin)) return callback(null, true);
        return callback(new Error('Not allowed by CORS'));
    },
    methods: ['POST', 'GET', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    maxAge: 600,
}));

app.use(bodyParser.json({ limit: '100kb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '100kb' }));

// Basic rate limiting for API endpoints
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // per IP
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api/', apiLimiter);

// Cache-control: prevent caching of API responses
app.use('/api/', (req, res, next) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    next();
});

// Simple input sanitization helpers
function sanitizeString(input, maxLength = 500) {
    if (typeof input !== 'string') return '';
    const trimmed = input.trim().slice(0, maxLength);
    return trimmed.replace(/[\u0000-\u001F\u007F]/g, '');
}

function isValidEmail(email) {
    if (typeof email !== 'string') return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

// Create transporters for different email accounts
const serviceTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.SERVICE_EMAIL,
        pass: process.env.SERVICE_PASSWORD
    }
});

const salesTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.SALES_EMAIL,
        pass: process.env.SALES_PASSWORD
    }
});

// Verify transporters
serviceTransporter.verify((error, success) => {
    if (error) {
        console.log('Service Email Error:', error.message);
    } else {
        console.log('✓ Service Email Server is ready to send messages');
    }
});

salesTransporter.verify((error, success) => {
    if (error) {
        console.log('Sales Email Error:', error.message);
    } else {
        console.log('✓ Sales Email Server is ready to send messages');
    }
});

// Contact Form Handler (Service Email)
app.post('/api/contact', async (req, res) => {
    const name = sanitizeString(req.body.name, 120);
    const email = sanitizeString(req.body.email, 254);
    const phone = sanitizeString(req.body.phone, 40);
    const subject = sanitizeString(req.body.subject, 200);
    const message = sanitizeString(req.body.message, 5000);

    if (!isValidEmail(email) || !name || !subject || !message) {
        return res.status(400).json({ success: false, message: 'Invalid input' });
    }

    // Email to admin
    const adminMailOptions = {
        from: `"Orange City Housing Finance" <${process.env.SERVICE_EMAIL}>`,
        to: process.env.SERVICE_EMAIL,
        replyTo: email,
        subject: `Contact Form: ${subject}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #F79420;">New Contact Form Submission</h2>
                <div style="background-color: #f5f5f5; padding: 20px; border-radius: 5px;">
                    <p><strong>Name:</strong> ${name}</p>
                    <p><strong>Email:</strong> ${email}</p>
                    <p><strong>Phone:</strong> ${phone}</p>
                    <p><strong>Subject:</strong> ${subject}</p>
                    <p><strong>Message:</strong></p>
                    <p style="background-color: white; padding: 15px; border-radius: 3px;">${message}</p>
                </div>
                <p style="color: #666; font-size: 12px; margin-top: 20px;">
                    This email was sent from the Orange City Housing Finance contact form.
                </p>
            </div>
        `
    };

    // Thank you email to user
    const userMailOptions = {
        from: `"Orange City Housing Finance" <${process.env.SERVICE_EMAIL}>`,
        to: email,
        subject: 'Thank you for contacting Orange City Housing Finance',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background-color: #F79420; padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">Orange City Housing Finance</h1>
                </div>
                <div style="padding: 30px; background-color: #f9f9f9;">
                    <h2 style="color: #333;">Thank You for Reaching Out!</h2>
                    <p>Dear ${name},</p>
                    <p>We have received your message and appreciate you taking the time to contact us.</p>
                    
                    <div style="background-color: white; padding: 20px; border-left: 4px solid #F79420; margin: 20px 0;">
                        <p style="margin: 0;"><strong>Your inquiry details:</strong></p>
                        <p style="margin: 10px 0 0 0;"><strong>Subject:</strong> ${subject}</p>
                        <p style="margin: 5px 0 0 0;"><strong>Message:</strong> ${message}</p>
                    </div>
                    
                    <p>Our team will review your message and get back to you within 24-48 business hours.</p>
                    
                    <div style="background-color: #eff2f6; padding: 20px; border-radius: 5px; margin-top: 20px;">
                        <h3 style="color: #333; margin-top: 0;">Need Immediate Assistance?</h3>
                        <p style="margin: 5px 0;"><strong>Phone:</strong> +91 8655306160</p>
                        <p style="margin: 5px 0;"><strong>Email:</strong> support@ochfl.in</p>
                        <p style="margin: 5px 0;"><strong>Office Hours:</strong> Monday - Saturday, 10:00 AM - 6:00 PM</p>
                    </div>
                    
                    <p style="margin-top: 30px;">Best regards,<br/>
                    <strong>Orange City Housing Finance Team</strong></p>
                </div>
                <div style="background-color: #333; padding: 20px; text-align: center; color: white; font-size: 12px;">
                    <p style="margin: 0;">Plot No 34, Shree Gajanan Krupa, Behind Central Bank, Canal Road</p>
                    <p style="margin: 5px 0;">Ramdaspeth, Nagpur – 440 010</p>
                </div>
            </div>
        `
    };

    try {
        // Send admin email
        await serviceTransporter.sendMail(adminMailOptions);
        await serviceTransporter.sendMail(userMailOptions);
        
        res.status(200).json({ success: true, message: 'Contact form submitted successfully' });
    } catch (error) {
        console.error('✗ Contact Form Error:', error.message);
        res.status(500).json({ success: false, message: 'Failed to send message', error: error.message });
    }
});

// Loan Application Handler (Sales Email)
app.post('/api/loan', async (req, res) => {
    const name = sanitizeString(req.body.name, 120);
    const email = sanitizeString(req.body.email, 254);
    const phone = sanitizeString(req.body.phone, 40);
    const loan_purpose = sanitizeString(req.body.loan_purpose, 200);
    const loan_amount = parseInt(req.body.loan_amount, 10);
    const monthly_income = parseInt(req.body.monthly_income, 10);
    const additional_info = sanitizeString(req.body.additional_info || '', 5000);

    if (!isValidEmail(email) || !name || !loan_purpose || !Number.isFinite(loan_amount) || !Number.isFinite(monthly_income)) {
        return res.status(400).json({ success: false, message: 'Invalid input' });
    }

    // Email to admin (sales team)
    const adminMailOptions = {
        from: `"Orange City Housing Finance" <${process.env.SALES_EMAIL}>`,
        to: process.env.SALES_EMAIL,
        replyTo: email,
        subject: `New Loan Application - ${name}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #F79420;">New Loan Application</h2>
                <div style="background-color: #f5f5f5; padding: 20px; border-radius: 5px;">
                    <h3 style="color: #333; border-bottom: 2px solid #F79420; padding-bottom: 10px;">Applicant Information</h3>
                    <p><strong>Name:</strong> ${name}</p>
                    <p><strong>Email:</strong> ${email}</p>
                    <p><strong>Phone:</strong> ${phone}</p>
                    
                    <h3 style="color: #333; border-bottom: 2px solid #F79420; padding-bottom: 10px; margin-top: 20px;">Loan Details</h3>
                    <p><strong>Purpose of Loan:</strong> ${loan_purpose || 'Not specified'}</p>
                    <p><strong>Loan Amount:</strong> ₹${loan_amount.toLocaleString('en-IN')}</p>
                    <p><strong>Monthly Income:</strong> ₹${monthly_income.toLocaleString('en-IN')}</p>
                    
                    ${additional_info ? `
                    <h3 style="color: #333; border-bottom: 2px solid #F79420; padding-bottom: 10px; margin-top: 20px;">Additional Information</h3>
                    <p style="background-color: white; padding: 15px; border-radius: 3px;">${additional_info}</p>
                    ` : ''}
                </div>
                <p style="color: #666; font-size: 12px; margin-top: 20px;">
                    This email was sent from the Orange City Housing Finance loan application form.
                </p>
            </div>
        `
    };

    // Thank you email to user
    const userMailOptions = {
        from: `"Orange City Housing Finance" <${process.env.SALES_EMAIL}>`,
        to: email,
        subject: 'Thank you for your Loan Application - Orange City Housing Finance',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background-color: #F79420; padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">Orange City Housing Finance</h1>
                </div>
                <div style="padding: 30px; background-color: #f9f9f9;">
                    <h2 style="color: #333;">Thank You for Your Loan Application!</h2>
                    <p>Dear ${name},</p>
                    <p>We have successfully received your loan application. Thank you for choosing Orange City Housing Finance for your financial needs.</p>
                    
                    <div style="background-color: white; padding: 20px; border-left: 4px solid #F79420; margin: 20px 0;">
                        <p style="margin: 0;"><strong>Application Summary:</strong></p>
                        <p style="margin: 10px 0 0 0;"><strong>Purpose:</strong> ${loan_purpose}</p>
                        <p style="margin: 5px 0 0 0;"><strong>Loan Amount:</strong> ₹${parseInt(loan_amount).toLocaleString('en-IN')}</p>
                        <p style="margin: 5px 0 0 0;"><strong>Monthly Income:</strong> ₹${parseInt(monthly_income).toLocaleString('en-IN')}</p>
                    </div>
                    
                    <h3 style="color: #333;">What Happens Next?</h3>
                    <ol style="line-height: 1.8;">
                        <li>Our loan specialists will review your application within 24-48 hours</li>
                        <li>We will verify your information and assess your eligibility</li>
                        <li>You will receive a call from our team to discuss the next steps</li>
                        <li>Required documents will be collected for processing</li>
                    </ol>
                    
                    <div style="background-color: #e8f5e9; padding: 20px; border-radius: 5px; margin-top: 20px;">
                        <h3 style="color: #2e7d32; margin-top: 0;">Keep These Documents Ready:</h3>
                        <ul style="line-height: 1.8; color: #333;">
                            <li>Identity Proof (Aadhaar/PAN Card)</li>
                            <li>Address Proof</li>
                            <li>Income Proof (Salary Slips/ITR)</li>
                            <li>Bank Statements (Last 6 months)</li>
                            <li>Property Documents (if applicable)</li>
                        </ul>
                    </div>
                    
                    <div style="background-color: #eff2f6; padding: 20px; border-radius: 5px; margin-top: 20px;">
                        <h3 style="color: #333; margin-top: 0;">Contact Our Sales Team:</h3>
                        <p style="margin: 5px 0;"><strong>Phone:</strong> +91 8655306160</p>
                        <p style="margin: 5px 0;"><strong>Email:</strong> sales@ochfl.in</p>
                        <p style="margin: 5px 0;"><strong>Office Hours:</strong> Monday - Saturday, 10:00 AM - 6:00 PM</p>
                    </div>
                    
                    <p style="margin-top: 30px;">We look forward to helping you achieve your financial goals!</p>
                    <p>Best regards,<br/>
                    <strong>Orange City Housing Finance Sales Team</strong></p>
                </div>
                <div style="background-color: #333; padding: 20px; text-align: center; color: white; font-size: 12px;">
                    <p style="margin: 0;">C-701, Marathon Innova, Ganpatrao Kadam Marg</p>
                    <p style="margin: 5px 0;">Lower Parel West, Mumbai – 400 013</p>
                </div>
            </div>
        `
    };

    try {
        // Send admin email
        await salesTransporter.sendMail(adminMailOptions);
        await salesTransporter.sendMail(userMailOptions);
        
        res.status(200).json({ success: true, message: 'Loan application submitted successfully' });
    } catch (error) {
        console.error('✗ Loan Application Error:', error.message);
        res.status(500).json({ success: false, message: 'Failed to submit loan application', error: error.message });
    }
});

// Customer Complaint Handler (Service Email)
app.post('/api/complaint', async (req, res) => {
    const name = sanitizeString(req.body.name, 120);
    const email = sanitizeString(req.body.email, 254);
    const phone = sanitizeString(req.body.phone, 40);
    const complaint_type = sanitizeString(req.body.complaint_type, 200);
    const query_description = sanitizeString(req.body.query_description, 5000);

    if (!isValidEmail(email) || !name || !complaint_type || !query_description) {
        return res.status(400).json({ success: false, message: 'Invalid input' });
    }

    // Email to admin
    const adminMailOptions = {
        from: `"Orange City Housing Finance" <${process.env.SERVICE_EMAIL}>`,
        to: process.env.SERVICE_EMAIL,
        replyTo: email,
        subject: `Customer Complaint: ${complaint_type}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #F79420;">New Customer Complaint</h2>
                <div style="background-color: #fff3cd; padding: 15px; border-left: 4px solid #ffc107; margin-bottom: 20px;">
                    <p style="margin: 0; color: #856404;"><strong>Priority: Customer Complaint</strong></p>
                </div>
                <div style="background-color: #f5f5f5; padding: 20px; border-radius: 5px;">
                    <h3 style="color: #333; border-bottom: 2px solid #F79420; padding-bottom: 10px;">Customer Information</h3>
                    <p><strong>Name:</strong> ${name}</p>
                    <p><strong>Email:</strong> ${email}</p>
                    <p><strong>Phone:</strong> ${phone}</p>
                    <p><strong>Complaint Type:</strong> ${complaint_type}</p>
                    
                    <h3 style="color: #333; border-bottom: 2px solid #F79420; padding-bottom: 10px; margin-top: 20px;">Complaint Details</h3>
                    <p style="background-color: white; padding: 15px; border-radius: 3px;">${query_description}</p>
                </div>
                <p style="color: #666; font-size: 12px; margin-top: 20px;">
                    This email was sent from the Orange City Housing Finance customer complaint form.
                </p>
            </div>
        `
    };

    // Thank you email to user
    const userMailOptions = {
        from: `"Orange City Housing Finance" <${process.env.SERVICE_EMAIL}>`,
        to: email,
        subject: 'Your Complaint Has Been Received - Orange City Housing Finance',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background-color: #F79420; padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">Orange City Housing Finance</h1>
                </div>
                <div style="padding: 30px; background-color: #f9f9f9;">
                    <h2 style="color: #333;">We've Received Your Complaint</h2>
                    <p>Dear ${name},</p>
                    <p>Thank you for bringing this matter to our attention. We take all customer concerns seriously and are committed to resolving your issue promptly.</p>
                    
                    <div style="background-color: white; padding: 20px; border-left: 4px solid #F79420; margin: 20px 0;">
                        <p style="margin: 0;"><strong>Complaint Details:</strong></p>
                        <p style="margin: 10px 0 0 0;"><strong>Type:</strong> ${complaint_type}</p>
                        <p style="margin: 5px 0 0 0;"><strong>Description:</strong> ${query_description}</p>
                    </div>
                    
                    <div style="background-color: #fff3cd; padding: 20px; border-radius: 5px; margin: 20px 0;">
                        <h3 style="color: #856404; margin-top: 0;">What Happens Next?</h3>
                        <ul style="line-height: 1.8; color: #333;">
                            <li>Your complaint has been logged in our system</li>
                            <li>Our support team will investigate the matter</li>
                            <li>We will contact you within 24-48 hours</li>
                            <li>You will receive regular updates on the resolution</li>
                        </ul>
                    </div>
                    
                    <div style="background-color: #e3f2fd; padding: 20px; border-radius: 5px; margin-top: 20px;">
                        <h3 style="color: #1976d2; margin-top: 0;">Escalation Contact:</h3>
                        <p style="margin: 5px 0;">If you don't hear from us within 48 hours or need immediate assistance:</p>
                        <p style="margin: 10px 0 5px 0;"><strong>Phone:</strong> +91 8655306160</p>
                        <p style="margin: 5px 0;"><strong>Email:</strong> support@ochfl.in</p>
                        <p style="margin: 5px 0;"><strong>Office Hours:</strong> Monday - Saturday, 10:00 AM - 6:00 PM</p>
                    </div>
                    
                    <p style="margin-top: 30px;">We apologize for any inconvenience and appreciate your patience as we work to resolve this matter.</p>
                    <p>Best regards,<br/>
                    <strong>Orange City Housing Finance Customer Support Team</strong></p>
                </div>
                <div style="background-color: #333; padding: 20px; text-align: center; color: white; font-size: 12px;">
                    <p style="margin: 0;">Plot No 34, Shree Gajanan Krupa, Behind Central Bank, Canal Road</p>
                    <p style="margin: 5px 0;">Ramdaspeth, Nagpur – 440 010</p>
                </div>
            </div>
        `
    };

    try {
        // Send admin email
        await serviceTransporter.sendMail(adminMailOptions);
        await serviceTransporter.sendMail(userMailOptions);
        
        res.status(200).json({ success: true, message: 'Complaint submitted successfully' });
    } catch (error) {
        console.error('✗ Complaint Form Error:', error.message);
        res.status(500).json({ success: false, message: 'Failed to submit complaint', error: error.message });
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'Server is running' });
});

// Start server
app.listen(PORT, () => {
    console.log(`\n🚀 Server is running on port ${PORT}`);
    console.log(`📧 API endpoints available at http://localhost:${PORT}/api/`);
});