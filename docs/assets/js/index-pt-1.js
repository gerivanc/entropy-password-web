        // Binary rain animation
        document.addEventListener('DOMContentLoaded', function() {
            const binaryRain = document.getElementById('binaryRain');
            const digits = ['0', '1'];
            const digitCount = 100;
            
            for (let i = 0; i < digitCount; i++) {
                const digit = document.createElement('div');
                digit.className = 'binary-digit';
                digit.textContent = digits[Math.floor(Math.random() * digits.length)];
                
                // Random position
                const left = Math.random() * 100;
                digit.style.left = `${left}%`;
                
                // Random animation duration and delay
                const duration = 10 + Math.random() * 20;
                const delay = Math.random() * 5;
                digit.style.animationDuration = `${duration}s`;
                digit.style.animationDelay = `${delay}s`;
                
                // Random font size
                const fontSize = 10 + Math.random() * 10;
                digit.style.fontSize = `${fontSize}px`;
                
                // Random opacity
                const opacity = 0.1 + Math.random() * 0.3;
                digit.style.opacity = opacity;
                
                binaryRain.appendChild(digit);
            }
        });
		
		// 🔒 Sanitization and Safety Functions
		// Note: not currently called from this landing page (docs/index.html) — the
		// live generator logic lives in entropyweb.html. Kept here for reuse/reference.
			function sanitizeHTML(input) {
				if (typeof input !== 'string') return '';
				
				const div = document.createElement('div');
				div.textContent = input;
				return div.innerHTML;
			}

			function validatePasswordLength(length) {
				const minLength = 15;
				const maxLength = 128;
				
				if (length < minLength || length > maxLength) {
					throw new Error(`O tamanho deve estar entre ${minLength} e ${maxLength} caracteres`);
				}
				return Math.floor(length);
			}

			function secureRandom(max) {
				// Rejection sampling avoids modulo bias: a plain "% max" skews low
				// values whenever max does not evenly divide 2^32, which is exactly
				// the kind of non-uniformity a cryptographic RNG should not have.
				const range = Math.floor(0x100000000 / max) * max;
				const randomBuffer = new Uint32Array(1);
				let value;
				do {
					window.crypto.getRandomValues(randomBuffer);
					value = randomBuffer[0];
				} while (value >= range);
				return value % max;
			}
    
