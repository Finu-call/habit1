// auth.js - Handles Firebase Authentication on index.html
import { auth, db } from './firebase-config.js';
import { 
    signInWithEmailAndPassword, 
    createUserWithEmailAndPassword, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/12.12.0/firebase-auth.js";
import { ref, set } from "https://www.gstatic.com/firebasejs/12.12.0/firebase-database.js";

// ==========================================
// EMAILJS CONFIGURATION
// Create an account at https://www.emailjs.com/
// ==========================================
const EMAILJS_PUBLIC_KEY = "xfP5-G0RwmqTF4zXl"; // Replace with your Public Key
const EMAILJS_SERVICE_ID = "service_v6qjwy8"; // Replace with your Service ID
const EMAILJS_TEMPLATE_ID = "template_uzmp39r"; // Replace with your Template ID

// Initialize EmailJS
if (typeof emailjs !== 'undefined') {
    emailjs.init(EMAILJS_PUBLIC_KEY);
}

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('login-form');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');
    const toggleBtn = document.getElementById('toggle-signup');
    const errorMsg = document.getElementById('auth-error-msg');
    const submitBtnText = document.getElementById('submit-btn-text');
    const titleSpan = document.getElementById('auth-subtitle');

    // OTP Section Elements
    const otpSection = document.getElementById('otp-section');
    const otpInputs = document.querySelectorAll('.otp-input');
    const verifyOtpBtn = document.getElementById('verify-otp-btn');
    const otpEmailDisplay = document.getElementById('otp-email-display');
    const resendOtpBtn = document.getElementById('resend-otp');
    const backToSignupBtn = document.getElementById('back-to-signup');

    let isLoginMode = true;
    let generatedOTP = null;
    let pendingSignupData = { email: '', password: '' };

    // Listen for Auth state
    onAuthStateChanged(auth, (user) => {
        if (user) {
            window.location.href = 'dashboard.html';
        }
    });

    // Toggle between Login & Sign Up
    toggleBtn.addEventListener('click', (e) => {
        e.preventDefault();
        isLoginMode = !isLoginMode;
        
        errorMsg.classList.add('hidden');
        emailInput.value = '';
        passwordInput.value = '';

        if (isLoginMode) {
            submitBtnText.textContent = 'Sign In';
            toggleBtn.parentElement.innerHTML = `Don't have an account? <a href="#" id="toggle-signup" class="accent-link">Create one now</a>`;
            titleSpan.textContent = "Welcome back. Let's crush those goals.";
        } else {
            submitBtnText.textContent = 'Create Account';
            toggleBtn.parentElement.innerHTML = `Already have an account? <a href="#" id="toggle-signup" class="accent-link">Sign In here</a>`;
            titleSpan.textContent = "Your new journey starts today.";
        }
        
        document.getElementById('toggle-signup').addEventListener('click', toggleBtn.click.bind(toggleBtn));
    });

    // Handle Form Submit
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = emailInput.value.trim();
        const password = passwordInput.value.trim();

        if (!email || !password) {
            showError('Please fill in all fields.');
            return;
        }

        errorMsg.classList.add('hidden');

        try {
            if (isLoginMode) {
                submitBtnText.textContent = 'Loading...';
                await signInWithEmailAndPassword(auth, email, password);
            } else {
                // SIGN UP FLOW: Send OTP first
                submitBtnText.textContent = 'Sending OTP...';
                pendingSignupData = { email, password };
                await sendOTP(email);
            }
        } catch (error) {
            handleAuthError(error);
            submitBtnText.textContent = isLoginMode ? 'Sign In' : 'Create Account';
        }
    });

    // --- OTP Logic ---

    async function sendOTP(email) {
        // Generate 6-digit OTP
        generatedOTP = Math.floor(100000 + Math.random() * 900000).toString();
        console.log("Generated OTP:", generatedOTP); // For development testing

        try {
            // Send email via EmailJS
            await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
                to_email: email,
                otp_code: generatedOTP,
                app_name: "HabitFlow"
            });

            // Show OTP section
            form.classList.add('hidden');
            document.querySelector('.auth-divider').classList.add('hidden');
            document.querySelector('.auth-footer').classList.add('hidden');
            otpSection.classList.remove('hidden');
            otpEmailDisplay.textContent = email;
            
            // Focus first input
            otpInputs[0].focus();
        } catch (error) {
            console.error("EmailJS Error:", error);
            showError("Failed to send OTP. Please check your EmailJS configuration.");
            submitBtnText.textContent = 'Create Account';
        }
    }

    // OTP Input Autofocus & Handling
    otpInputs.forEach((input, index) => {
        input.addEventListener('input', (e) => {
            if (e.target.value.length === 1 && index < otpInputs.length - 1) {
                otpInputs[index + 1].focus();
            }
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' && !e.target.value && index > 0) {
                otpInputs[index - 1].focus();
            }
        });
    });

    // Verify OTP
    verifyOtpBtn.addEventListener('click', async () => {
        const enteredOTP = Array.from(otpInputs).map(input => input.value).join('');
        
        if (enteredOTP.length !== 6) {
            showError("Please enter the full 6-digit code.");
            return;
        }

        if (enteredOTP === generatedOTP) {
            verifyOtpBtn.textContent = 'Verifying...';
            try {
                // OTP Verified, create user in Firebase
                const userCredential = await createUserWithEmailAndPassword(
                    auth, 
                    pendingSignupData.email, 
                    pendingSignupData.password
                );
                const user = userCredential.user;
                
                await set(ref(db, 'users/' + user.uid), {
                    habits: [],
                    records: {}
                });
                
                // Redirect will happen via onAuthStateChanged
            } catch (error) {
                handleAuthError(error);
                verifyOtpBtn.textContent = 'Verify Code';
            }
        } else {
            showError("Invalid OTP code. Please try again.");
            // Clear inputs on failure
            otpInputs.forEach(input => input.value = '');
            otpInputs[0].focus();
        }
    });

    resendOtpBtn.addEventListener('click', (e) => {
        e.preventDefault();
        sendOTP(pendingSignupData.email);
    });

    backToSignupBtn.addEventListener('click', (e) => {
        e.preventDefault();
        otpSection.classList.add('hidden');
        form.classList.remove('hidden');
        document.querySelector('.auth-divider').classList.remove('hidden');
        document.querySelector('.auth-footer').classList.remove('hidden');
        submitBtnText.textContent = 'Create Account';
    });

    function handleAuthError(error) {
        let msg = error.message;
        if (error.code === 'auth/invalid-credential') msg = "Invalid email or password";
        if (error.code === 'auth/email-already-in-use') msg = "Account already exists";
        if (error.code === 'auth/weak-password') msg = "Password should be at least 6 characters";
        showError(msg);
    }

    function showError(msg) {
        errorMsg.textContent = msg;
        errorMsg.classList.remove('hidden');
    }
});
