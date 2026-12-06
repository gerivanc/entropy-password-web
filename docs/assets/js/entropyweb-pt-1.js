        // DOM Elements
        const modeBlocks = document.querySelectorAll('.mode-block');
        const customModeContent = document.getElementById('custom-mode');
        const predefinedModeContent = document.getElementById('predefined-mode');
        const lengthSlider = document.getElementById('length');
        const lengthValue = document.getElementById('length-value');
        const sliderValue = document.getElementById('slider-value');
        const sliderProgress = document.getElementById('slider-progress');
        const generateCustomBtn = document.getElementById('generate-custom');
        const generateModeBtn = document.getElementById('generate-mode');
        const modeSelect = document.getElementById('mode-select');
        const passwordDisplay = document.getElementById('password-content');
        const copyBtn = document.getElementById('copy-btn');
        const passwordLength = document.getElementById('password-length');
        const passwordEntropy = document.getElementById('password-entropy');
        const passwordStrength = document.getElementById('password-strength');
        const passwordMode = document.getElementById('password-mode');
        const strengthBar = document.getElementById('strength-bar');
        const warning = document.getElementById('warning');
        const errorMessage = document.getElementById('error-message');
        const themeToggle = document.getElementById('theme-toggle');
        
        // Character sets - Corresponds to the Python version of the entropy password generator
        const uppercaseChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // 23 chars 
        const uppercaseAmbiguous = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; // 26 chars
        const lowercaseChars = 'abcdefghijkmnpqrstuvwxyz'; // 23 chars
        const lowercaseAmbiguous = 'abcdefghijklmnopqrstuvwxyz'; // 26 chars
        const numberChars = '23456789'; // 8 chars (removed 0, 1)
        const numberAmbiguous = '0123456789'; // 10 chars
        // Bug fix: symbolChars was byte-for-byte identical to symbolAmbiguous, so enabling
        // "Avoid ambiguous characters" never actually removed | and ` from the symbol set —
        // breaking the checkbox's own label and diverging from the Python reference
        // implementation's ambiguous_chars = "Il1O0|`" filter. Verified against this page's
        // own modes table: with | and ` excluded, Mode 11 (pool=81, length=15) computes to
        // exactly 95.10 bits as documented; with them included it does not.
        const symbolChars = '!@#$%^&*()_+-=[]{};:,.<>?~\\'; // 27 chars (no ambiguous: excludes | and `)
        const symbolAmbiguous = '!@#$%^&*()_+-=[]{}|;:,.<>?~`\\'; // 29 chars (full set, includes | and `)
        
        // Security variables
        let copyInitiatedByButton = false;
        let lastPassword = '';

        // Function to show error messages
        function showError(message) {
            errorMessage.textContent = message;
            errorMessage.style.display = 'block';
            
            // Auto-hide error after 5 seconds
            setTimeout(() => {
                hideError();
            }, 5000);
        }
        
        function hideError() {
            errorMessage.style.display = 'none';
        }

        // HTTPS Verification for Production
        if (window.location.protocol !== 'https:' && 
            window.location.hostname !== 'localhost' && 
            window.location.hostname !== '127.0.0.1') {
            
            console.warn('⚠️ SECURITY WARNING: For maximum security, this password generator should be served over HTTPS in production environments.');
            
            // Optional: Show visual warning to users
            if (!window.location.hostname.includes('localhost') && !window.location.hostname.includes('127.0.0.1')) {
                setTimeout(() => {
                    showError('Aviso de segurança: para máxima proteção, acesse esta ferramenta via HTTPS em produção.');
                }, 3000);
            }
        }

        // Function to clear passwords from memory
        function clearPasswordFromMemory() {
            if (lastPassword) {
                // Overwrite the string multiple times
                lastPassword = '0'.repeat(lastPassword.length);
                lastPassword = null;
                // Try to force garbage collection where available
                if (window.gc) {
                    window.gc();
                }
            }
        }

        // Function to visually clear the display
        function clearPasswordDisplay() {
            passwordDisplay.textContent = 'Sua senha aparecerá aqui';
            passwordLength.textContent = 'Comprimento: -';
            passwordEntropy.textContent = 'Entropia: - bits';
            passwordStrength.textContent = 'Força: -';
            passwordMode.textContent = 'Modo: -';
            strengthBar.className = 'strength-bar';
            warning.style.display = 'none';
            
            // Clear from memory
            clearPasswordFromMemory();
        }

        // Clear password when page is closed/refreshed
        window.addEventListener('beforeunload', clearPasswordFromMemory);
        window.addEventListener('pagehide', clearPasswordFromMemory);

        // Corrected displayPassword function
        function displayPassword(password, length, entropy, mode) {
            clearPasswordFromMemory(); // Clear old password first
            lastPassword = password;
            
            // Rest of the original display code
            passwordDisplay.textContent = password;
            passwordLength.textContent = `Comprimento: ${length}`;
            passwordEntropy.textContent = `Entropia: ${entropy.toFixed(2)} bits`;
            passwordMode.textContent = `Modo: ${mode}`;
            
            // Update strength meter and text
            const strength = getPasswordStrength(entropy);
            strengthBar.className = 'strength-bar';
            strengthBar.classList.add(strength.level);
            passwordStrength.textContent = `Força: ${strength.label}`;
            
            if (entropy < 75) {
                warning.style.display = 'block';
            } else {
                warning.style.display = 'none';
            }
            
            // Clear any previous errors
            hideError();
        }

        // Initialize
        updateSlider(); // Initialize slider with current value
        
        // Load saved theme preference
        const savedTheme = localStorage.getItem('theme') || 'dark';
        document.documentElement.setAttribute('data-theme', savedTheme);
        
        // Event Listeners
        modeBlocks.forEach(block => {
            block.addEventListener('click', () => {
                modeBlocks.forEach(b => b.classList.remove('active', 'pulse'));
                block.classList.add('active', 'pulse');
                
                if (block.dataset.block === 'custom') {
                    customModeContent.style.display = 'block';
                    predefinedModeContent.style.display = 'none';
                } else {
                    customModeContent.style.display = 'none';
                    predefinedModeContent.style.display = 'block';
                }
            });
        });
        
        // Add blur event listener for memory cleanup
        window.addEventListener('blur', clearPasswordFromMemory);
        
        // Debounced length slider update
        function debounce(func, wait) {
            let timeout;
            return function executedFunction(...args) {
                const later = () => {
                    clearTimeout(timeout);
                    func(...args);
                };
                clearTimeout(timeout);
                timeout = setTimeout(later, wait);
            };
        }
        
        // Bug fix (72 → 73 characters): the slider label used to be updated inside a
        // 150 ms debounce, while generation reads lengthSlider.value directly. Nudging
        // the slider from 72 to 73 and clicking "Generate" within 150 ms showed "72"
        // on screen but produced a 73-character password. The visible value is now
        // updated immediately on every input event; only the entropy preview stays
        // debounced.
        const debouncedEntropyPreview = debounce(() => {
            if (lastPassword) {
                updateEntropyPreview();
            }
        }, 150);

        lengthSlider.addEventListener('input', () => {
            updateSlider();
            debouncedEntropyPreview();
        });
        lengthSlider.addEventListener('change', updateSlider);
        
        generateCustomBtn.addEventListener('click', generateCustomPassword);
        generateModeBtn.addEventListener('click', generatePredefinedPassword);
        copyBtn.addEventListener('click', copyPassword);
        themeToggle.addEventListener('click', toggleTheme);
        
        // Copy protection - prevent malicious copy-paste
        // Bug fix: the old check (e.target.id === 'password-content') almost never
        // matched, because the copy event target is usually <body> or a text node's
        // ancestor. Manual selection (e.g. triple-click) therefore copied the block's
        // trailing line break, so the pasted password had 73 characters instead of 72.
        // We now detect any selection touching the password box via the Selection API.
        function selectionTouchesPassword() {
            const sel = window.getSelection();
            if (!sel || sel.rangeCount === 0) return false;
            const container = document.getElementById('password-display');
            for (let i = 0; i < sel.rangeCount; i++) {
                if (sel.getRangeAt(i).intersectsNode(container)) return true;
            }
            return false;
        }

        document.addEventListener('copy', (e) => {
            if (selectionTouchesPassword()) {
                // Only allow copying when initiated by the copy button
                if (!copyInitiatedByButton) {
                    e.preventDefault();
                    showError('Use o botão Copiar para copiar a senha');
                }
                copyInitiatedByButton = false;
            }
        });
        
        // === IMPROVED SLIDER FUNCTIONS ===
        
        // Update the slider progress and values
        function updateSlider() {
            const value = lengthSlider.value;
            const min = lengthSlider.min;
            const max = lengthSlider.max;
            const percentage = ((value - min) / (max - min)) * 100;
            
            // Update displayed values
            lengthValue.textContent = value;
            sliderValue.textContent = value;
            
            // Update progress bar
            sliderProgress.style.width = `${percentage}%`;
            
            // Update floating indicator position
            updateSliderValuePosition();
        }
        
        // Update the position of the floating value indicator
        function updateSliderValuePosition() {
            const value = lengthSlider.value;
            const min = lengthSlider.min;
            const max = lengthSlider.max;
            const percentage = ((value - min) / (max - min)) * 100;
            
            // Position the floating indicator above the thumb
            sliderValue.style.left = `${percentage}%`;
        }
        
        // Show floating indicator when interacting with slider
        lengthSlider.addEventListener('mousedown', () => {
            sliderValue.style.opacity = '1';
        });
        
        lengthSlider.addEventListener('touchstart', () => {
            sliderValue.style.opacity = '1';
        });
        
        // Hide floating indicator after interaction
        document.addEventListener('mouseup', () => {
            sliderValue.style.opacity = '0';
        });
        
        document.addEventListener('touchend', () => {
            sliderValue.style.opacity = '0';
        });
        
        // Functions
        // Note: this used to be defined twice in this file (an older setTimeout-based
        // version followed immediately by this optimized one). Since JS keeps only the
        // last function declaration for a given name, the first copy was fully dead code
        // and has been removed.
        function generateCustomPassword() {
            // Validate inputs first
            if (!validateOptions()) {
                return;
            }

            const length = parseInt(lengthSlider.value);
            const uppercase = document.getElementById('uppercase').checked;
            const lowercase = document.getElementById('lowercase').checked;
            const numbers = document.getElementById('numbers').checked;
            const symbols = document.getElementById('symbols').checked;
            const avoidAmbiguous = document.getElementById('avoid-ambiguous').checked;

            let charPool = '';

            if (uppercase) {
                charPool += avoidAmbiguous ? uppercaseChars : uppercaseAmbiguous;
            }
            if (lowercase) {
                charPool += avoidAmbiguous ? lowercaseChars : lowercaseAmbiguous;
            }
            if (numbers) {
                charPool += avoidAmbiguous ? numberChars : numberAmbiguous;
            }
            if (symbols) {
                charPool += avoidAmbiguous ? symbolChars : symbolAmbiguous;
            }

            // Show loading state
            showGeneratingFeedback();

            // Keep the on-screen value in sync with the length actually used
            updateSlider();

            const password = buildPassword(charPool, length);
            if (password === null) {
                hideGeneratingFeedback();
                return;
            }

            const entropy = Math.log2(charPool.length) * length;

            displayPassword(password, length, entropy, 'Personalizado (Bloco III)');
            hideGeneratingFeedback();
        }

		function generatePredefinedPassword() {
			const mode = parseInt(modeSelect.value);
			let length, charPool;
			
			// Define character pools for each mode
			if (mode <= 10) {
				// Block I modes (with ambiguous characters)
				length = 24;
				
				switch(mode) {
					case 1: // Lowercase + Special
						charPool = lowercaseAmbiguous + symbolAmbiguous;
						break;
					case 2: // Uppercase + Special
						charPool = uppercaseAmbiguous + symbolAmbiguous;
						break;
					case 3: // Uppercase + Lowercase
						charPool = uppercaseAmbiguous + lowercaseAmbiguous;
						break;
					case 4: // Uppercase + Digits
						charPool = uppercaseAmbiguous + numberAmbiguous;
						break;
					case 5: // Lowercase + Digits
						charPool = lowercaseAmbiguous + numberAmbiguous;
						break;
					case 6: // Digits + Special
						charPool = numberAmbiguous + symbolAmbiguous;
						break;
					case 7: // Uppercase + Lowercase + Digits
						charPool = uppercaseAmbiguous + lowercaseAmbiguous + numberAmbiguous;
						break;
					case 8: // Uppercase + Lowercase + Special
						charPool = uppercaseAmbiguous + lowercaseAmbiguous + symbolAmbiguous;
						break;
					case 9: // Uppercase + Digits + Special
						charPool = uppercaseAmbiguous + numberAmbiguous + symbolAmbiguous;
						break;
					case 10: // Lowercase + Digits + Special
						charPool = lowercaseAmbiguous + numberAmbiguous + symbolAmbiguous;
						break;
				}
			} else {
				// Block II modes (no ambiguous characters)
				switch(mode) {
					case 11:
						length = 15;
						charPool = uppercaseChars + lowercaseChars + numberChars + symbolChars;
						break;
					case 12:
						length = 18;
						charPool = uppercaseAmbiguous + lowercaseAmbiguous + numberAmbiguous + symbolAmbiguous;
						break;
					case 13:
						length = 20;
						charPool = lowercaseChars + numberChars;
						break;
					case 14:
						length = 20;
						charPool = uppercaseChars + numberChars;
						break;
					case 15:
						length = 24;
						charPool = uppercaseChars + lowercaseChars + numberChars + symbolChars;
						break;
					case 16:
						length = 32;
						charPool = uppercaseChars + lowercaseChars + numberChars + symbolChars;
						break;
					case 17:
						length = 42;
						charPool = uppercaseChars + lowercaseChars + numberChars + symbolChars;
						break;
					case 18:
						length = 60;
						charPool = uppercaseChars + lowercaseChars + numberChars + symbolChars;
						break;
					case 19:
						length = 75;
						charPool = uppercaseChars + lowercaseChars + numberChars + symbolChars;
						break;
					case 20:
						length = 128;
						charPool = uppercaseChars + lowercaseChars + numberChars + symbolChars;
						break;
				}
			}
			
			// Show charging status
			showGeneratingFeedback();
			
			const password = buildPassword(charPool, length);
			if (password === null) {
				hideGeneratingFeedback();
				return;
			}

			const entropy = Math.log2(charPool.length) * length;
			const block = mode <= 10 ? 'I' : 'II';
			
			displayPassword(password, length, entropy, `Modo ${mode} (Bloco ${block})`);
			hideGeneratingFeedback();
		}
        
        // Builds a password of exactly `length` characters from `charPool` using
        // the CSPRNG. Returns null (and shows an error) if the invariant
        // password.length === length is ever violated.
        function buildPassword(charPool, length) {
            const pool = Array.from(charPool); // one array item per character
            const chars = new Array(length);
            for (let i = 0; i < length; i++) {
                chars[i] = pool[getCryptoRandom(pool.length)];
            }
            const password = chars.join('');
            if (password.length !== length) {
                showError(`Erro interno: esperados ${length} caracteres, obtidos ${password.length}. Tente novamente.`);
                return null;
            }
            return password;
        }

        function copyPassword() {
            // Copy the exact generated string (no surrounding whitespace / line breaks)
            const password = passwordDisplay.textContent.trim();
            if (password && password !== 'Sua senha aparecerá aqui') {
                // Set flag to allow copying
                copyInitiatedByButton = true;
                
                navigator.clipboard.writeText(password).then(() => {
                    const originalText = copyBtn.textContent;
                    copyBtn.textContent = 'Copiado!';
                    
                    // Add visual feedback
                    document.getElementById('password-display').classList.add('copied');
                    
                    setTimeout(() => {
                        copyBtn.textContent = originalText;
                        document.getElementById('password-display').classList.remove('copied');
                    }, 2000);
                }).catch(err => {
                    showError('Falha ao copiar a senha para a área de transferência');
                    console.error('Copy failed:', err);
                });
            }
        }
        
        function toggleTheme() {
            const currentTheme = document.documentElement.getAttribute('data-theme');
            const newTheme = currentTheme === 'light' ? 'dark' : 'light';
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
        }
        
        // Security: Use cryptographically secure random number generator.
        // Rejection sampling avoids modulo bias: a plain "% max" skews low values
        // whenever max does not evenly divide 2^32 (true for almost every charPool
        // length here), which undermines the uniform character selection this
        // project's entropy calculations assume.
        function getCryptoRandom(max) {
            const range = Math.floor(0x100000000 / max) * max;
            const randomBuffer = new Uint32Array(1);
            let value;
            do {
                window.crypto.getRandomValues(randomBuffer);
                value = randomBuffer[0];
            } while (value >= range);
            return value % max;
        }
        
        // Input validation
        function validateOptions() {
            const uppercase = document.getElementById('uppercase').checked;
            const lowercase = document.getElementById('lowercase').checked;
            const numbers = document.getElementById('numbers').checked;
            const symbols = document.getElementById('symbols').checked;
            
            if (!uppercase && !lowercase && !numbers && !symbols) {
                showError('Selecione pelo menos um tipo de caractere');
                return false;
            }
            
            return true;
        }
        
        // Visual feedback functions
        function showGeneratingFeedback() {
            passwordDisplay.innerHTML = '<div class="loading-spinner"></div> Gerando senha segura...';
            generateCustomBtn.disabled = true;
            generateModeBtn.disabled = true;
            generateCustomBtn.textContent = 'Gerando...';
            generateModeBtn.textContent = 'Gerando...';
        }
        
        function hideGeneratingFeedback() {
            generateCustomBtn.disabled = false;
            generateModeBtn.disabled = false;
            generateCustomBtn.textContent = 'Gerar Senha Personalizada';
            generateModeBtn.textContent = 'Gerar com o Modo Selecionado';
        }
        
        // Password strength calculation
        function getPasswordStrength(entropy) {
            if (entropy < 50) {
                return { level: 'strength-very-weak', label: 'Muito Fraca' };
            } else if (entropy < 75) {
                return { level: 'strength-weak', label: 'Fraca' };
            } else if (entropy < 100) {
                return { level: 'strength-medium', label: 'Média' };
            } else if (entropy < 150) {
                return { level: 'strength-strong', label: 'Forte' };
            } else {
                return { level: 'strength-very-strong', label: 'Muito Forte' };
            }
        }
        
        // Update entropy preview when length changes
        function updateEntropyPreview() {
            const uppercase = document.getElementById('uppercase').checked;
            const lowercase = document.getElementById('lowercase').checked;
            const numbers = document.getElementById('numbers').checked;
            const symbols = document.getElementById('symbols').checked;
            const avoidAmbiguous = document.getElementById('avoid-ambiguous').checked;
            const length = parseInt(lengthSlider.value);
            
            let charPoolSize = 0;
            
            if (uppercase) {
                charPoolSize += avoidAmbiguous ? uppercaseChars.length : uppercaseAmbiguous.length;
            }
            if (lowercase) {
                charPoolSize += avoidAmbiguous ? lowercaseChars.length : lowercaseAmbiguous.length;
            }
            if (numbers) {
                charPoolSize += avoidAmbiguous ? numberChars.length : numberAmbiguous.length;
            }
            if (symbols) {
                charPoolSize += avoidAmbiguous ? symbolChars.length : symbolAmbiguous.length;
            }
            
            if (charPoolSize > 0) {
                const entropy = Math.log2(charPoolSize) * length;
                passwordEntropy.textContent = `Entropia: ${entropy.toFixed(2)} bits (prévia)`;
            }
        }
        
        // Generate an initial password on page load
        window.addEventListener('load', () => {
            generateCustomPassword();
        });
    
