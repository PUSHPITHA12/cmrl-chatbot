// CHATBOT START
// ==========================

function getSessionId() {
    let sid = localStorage.getItem("cmrl_session_id");
    if (!sid) {
        sid = 'session_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
        localStorage.setItem("cmrl_session_id", sid);
    }
    return sid;
}

async function fetchSuggestions() {
    try {
        let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
        const response = await fetch(baseUrl + "/api/suggestions", {
            headers: { "Bypass-Tunnel-Reminder": "true" }
        });
        if (response.ok) {
            const data = await response.json();
            renderSuggestions(data.suggestions);
        }
    } catch (e) {
        console.error("Error loading suggestions:", e);
        renderSuggestions([]);
    }
}

function renderSuggestions(suggestions) {
    const container = document.getElementById("suggestionsGrid");
    if (!container) return;
    container.innerHTML = "";
    suggestions.forEach(item => {
        const card = document.createElement("div");
        card.className = "suggestion-card";
        card.innerText = `${item.emoji} ${item.label}`;
        card.onclick = () => {
            userInput.value = item.label;
            handleMessage();
        };
        container.appendChild(card);
    });
}



class BotAvatarAnimator {
    constructor(elementId) {
        this.element = document.getElementById(elementId);
        if (!this.element) {
            console.warn("Avatar element not found: " + elementId);
            return;
        }
        this.cols = 4;
        this.rows = 4;
        this.currentFrame = 0;
        this.state = 'idle'; // 'idle', 'talking'
        this.animationInterval = null;
        this.cycleTimeout = null;

        // Set initial frame
        this.setFrame(0);

        // Start the continuous cycle loop
        this.startCycleLoop();
    }

    setFrame(index) {
        this.currentFrame = index;
        const col = index % this.cols;
        const row = Math.floor(index / this.cols);
        const x = (col * 100) / (this.cols - 1);
        const y = (row * 100) / (this.rows - 1);
        if (this.element) {
            this.element.style.backgroundPosition = `${x}% ${y}%`;
        }
    }

    clearAnimation() {
        if (this.animationInterval) {
            clearInterval(this.animationInterval);
            this.animationInterval = null;
        }
        if (this.cycleTimeout) {
            clearTimeout(this.cycleTimeout);
            this.cycleTimeout = null;
        }
    }

    startCycleLoop() {
        this.clearAnimation();
        this.state = 'idle';
        this.setFrame(0);

        const runCycle = () => {
            if (this.state !== 'idle') return;

            // Choose randomly between a quick Blink or a Say Hi/Wave cycle
            // to make it look alive every 3-5 seconds.
            const action = Math.random() < 0.45 ? 'blink' : 'waveHi';

            if (action === 'blink') {
                this.playBlink(() => {
                    const delay = 3000 + Math.random() * 2000;
                    this.cycleTimeout = setTimeout(runCycle, delay);
                });
            } else {
                this.playWaveHi(() => {
                    const delay = 3000 + Math.random() * 2000;
                    this.cycleTimeout = setTimeout(runCycle, delay);
                });
            }
        };

        // First run after a short delay
        this.cycleTimeout = setTimeout(runCycle, 1500);
    }

    playBlink(callback) {
        const blinkFrames = [0, 1, 2, 1, 0];
        let step = 0;
        this.clearAnimation();
        this.animationInterval = setInterval(() => {
            if (this.state !== 'idle') {
                this.clearAnimation();
                if (callback) callback();
                return;
            }
            this.setFrame(blinkFrames[step]);
            step++;
            if (step >= blinkFrames.length) {
                this.clearAnimation();
                if (callback) callback();
            }
        }, 80);
    }

    playWaveHi(callback) {
        // Raise hand: 0 -> 4 -> 5 -> 6 -> 7
        // Say Hi and Wave (Row 4): 12 -> 13 -> 14 -> 15 -> 12 -> 13 -> 14 -> 15
        // Lower hand: 7 -> 6 -> 5 -> 4 -> 0
        const raiseFrames = [0, 4, 5, 6, 7];
        const waveHiFrames = [12, 13, 14, 15, 12, 13, 14, 15];
        const lowerFrames = [7, 6, 5, 4, 0];
        const sequence = [...raiseFrames, ...waveHiFrames, ...lowerFrames];

        let step = 0;
        this.clearAnimation();
        this.animationInterval = setInterval(() => {
            if (this.state !== 'idle') {
                this.clearAnimation();
                if (callback) callback();
                return;
            }
            this.setFrame(sequence[step]);
            step++;
            if (step >= sequence.length) {
                this.clearAnimation();
                if (callback) callback();
            }
        }, 110);
    }

    triggerWave() {
        if (this.state === 'talking') return;
        this.clearAnimation();
        this.state = 'idle';
        this.playWaveHi(() => {
            this.startCycleLoop();
        });
    }

    startTalking() {
        if (this.state === 'talking') return;
        this.state = 'talking';
        this.clearAnimation();

        // Loop talking frames (Row 4)
        const talkFrames = [12, 13, 14, 15, 14, 13];
        let step = 0;
        this.animationInterval = setInterval(() => {
            this.setFrame(talkFrames[step % talkFrames.length]);
            step++;
        }, 130);
    }

    stopTalking() {
        if (this.state === 'talking') {
            this.startCycleLoop();
        }
    }
}

// // Init Location Widget
window.initLocationWidget = async function() {
    const widget = document.getElementById("locationWidget");
    if (!widget) return;
    
    // Make it visible immediately so the user sees it loading
    widget.style.display = "block";
    
    const locAddressEl = document.getElementById("locAddress");
    const locNearestStationEl = document.getElementById("locNearestStation");
    const locDistanceEl = document.getElementById("locDistance");
    const locLineBadgeEl = document.getElementById("locLineBadge");
    if (locAddressEl) locAddressEl.textContent = "Fetching...";
    if (locNearestStationEl) locNearestStationEl.textContent = "Locating nearest station...";
    if (locDistanceEl) locDistanceEl.textContent = "...";
    if (locLineBadgeEl) locLineBadgeEl.innerHTML = "";

    if (!navigator.geolocation) {
        if (locAddressEl) locAddressEl.textContent = "Not supported";
        if (locNearestStationEl) locNearestStationEl.textContent = "Geolocation is not supported by your browser";
        return;
    }
    
    const updateLocationInfo = async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        
        try {
            // Reverse Geocode
            const geocodeRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
            const geocodeData = await geocodeRes.json();
            
            let address = "Unknown Location";
            if(geocodeData && geocodeData.address) {
                const parts = [];
                if (geocodeData.address.suburb) parts.push(geocodeData.address.suburb);
                else if (geocodeData.address.neighbourhood) parts.push(geocodeData.address.neighbourhood);
                
                if (geocodeData.address.city) parts.push(geocodeData.address.city);
                else if (geocodeData.address.town) parts.push(geocodeData.address.town);
                else if (geocodeData.address.state_district) parts.push(geocodeData.address.state_district);
                
                if (parts.length > 0) address = parts.join(", ");
                else if (geocodeData.display_name) address = geocodeData.display_name.split(",").slice(0, 2).join(", ");
            }
            
            if (locAddressEl) locAddressEl.textContent = address;
            
            // Nearest Station
            let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
            const nearestRes = await fetch(baseUrl + "/api/nearest_station", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ lat, lng })
            });
            
            if (nearestRes.ok) {
                const nearestData = await nearestRes.json();
                if (nearestData.stations && nearestData.stations.length > 0) {
                    const nearest = nearestData.stations[0];
                    if (locNearestStationEl) locNearestStationEl.textContent = nearest.name + " Station";
                    
                    let distText = "";
                    if (nearest.distance_km < 1) {
                        distText = Math.round(nearest.distance_km * 1000) + " m Away";
                    } else {
                        distText = nearest.distance_km + " km Away";
                    }
                    if (locDistanceEl) locDistanceEl.textContent = distText;
                    
                    // Fallbacks for blueLine and greenLine if not defined yet
                    const bLine = (typeof blueLine !== 'undefined') ? blueLine : [];
                    const gLine = (typeof greenLine !== 'undefined') ? greenLine : [];
                    
                    let isBlue = bLine.some(b => b.toLowerCase() === nearest.name.toLowerCase() || b.toLowerCase().replace(" metro", "") === nearest.name.toLowerCase()) || nearest.name === "Alandur" || nearest.name === "MGR Central" || nearest.name === "Central";
                    let isGreen = gLine.some(g => g.toLowerCase() === nearest.name.toLowerCase() || g.toLowerCase().replace(" metro", "") === nearest.name.toLowerCase()) || nearest.name === "Alandur" || nearest.name === "MGR Central" || nearest.name === "Central";
                    
                    let badgeHtml = "";
                    if (isBlue && isGreen) {
                        badgeHtml = `<span style="color: #2563eb; margin-right: 2px;">●</span><span style="color: #10b981; margin-right: 4px;">●</span>Interchange`;
                    } else if (isBlue) {
                        badgeHtml = `<span style="color: #2563eb; margin-right: 4px;">●</span>Blue Line`;
                    } else if (isGreen) {
                        badgeHtml = `<span style="color: #10b981; margin-right: 4px;">●</span>Green Line`;
                    }
                    
                    if (locLineBadgeEl) {
                        locLineBadgeEl.style.display = "inline-flex";
                        locLineBadgeEl.style.alignItems = "center";
                        locLineBadgeEl.innerHTML = badgeHtml;
                    }
                    if (locDistanceEl) {
                        locDistanceEl.textContent = distText ? " • " + distText : "";
                    }
                } else {
                    if (locNearestStationEl) locNearestStationEl.textContent = "No stations found nearby";
                }
            } else {
                if (locNearestStationEl) locNearestStationEl.textContent = "Error fetching nearest station";
            }
        } catch(e) {
            console.error("Location widget error:", e);
            if (locNearestStationEl) locNearestStationEl.textContent = "Error loading location details";
        }
    };

    const startWatching = () => {
        if (window.mainLocWatchId) {
            navigator.geolocation.clearWatch(window.mainLocWatchId);
        }
        window.mainLocWatchId = navigator.geolocation.watchPosition(updateLocationInfo, (err) => {
            console.warn("Geolocation watch failed:", err);
            if (err.code === err.PERMISSION_DENIED) {
                if (locAddressEl && locAddressEl.textContent === "Fetching...") locAddressEl.textContent = "Access denied";
                if (locNearestStationEl && locNearestStationEl.textContent === "Locating nearest station...") {
                    locNearestStationEl.textContent = "Please enable location services to see your nearest station";
                }
            }
        }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
    };

    // Get position immediately
    navigator.geolocation.getCurrentPosition(
        (position) => {
            updateLocationInfo(position);
            startWatching();
        },
        (err) => {
            console.warn("Initial quick location fetch failed:", err);
            if (err.code === err.PERMISSION_DENIED) {
                if (locAddressEl) locAddressEl.textContent = "Access denied";
                if (locNearestStationEl) {
                    locNearestStationEl.textContent = "Please enable location services to see your nearest station";
                }
            } else {
                // If it failed due to timeout or availability but not permission, try starting the watch anyway
                startWatching();
            }
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
};

window.handleLocAction = function() {
    const stationText = document.getElementById("locNearestStation").textContent;
    if (stationText && stationText !== "..." && !stationText.includes("Searching") && !stationText.includes("Error") && !stationText.includes("No stations")) {
        const stationName = stationText.replace(" Station", "").trim();
        if (window.showTripPlannerUI) {
            window.showTripPlannerUI(stationName);
        }
    }
};

function initChatbotApp() {
    initLocationWidget();
    chatBox = document.getElementById("chatBox");
    chatContainer = document.getElementById("chatContainer");
    toggleBtn = document.getElementById("chatToggle");
    closeBtn = document.getElementById("closeChat");
    sendBtn = document.getElementById("sendBtn");
    userInput = document.getElementById("userInput");

    if (!chatBox || !sendBtn || !userInput) {
        console.error("Missing elements!");
        return;
    }

    // Back to Top button logic
    const backToTopBtn = document.getElementById("backToTopBtn");
    if (backToTopBtn && chatBox) {
        chatBox.addEventListener("scroll", () => {
            if (chatBox.scrollTop > 180) {
                backToTopBtn.style.display = "flex";
            } else {
                backToTopBtn.style.display = "none";
            }
        });
        backToTopBtn.addEventListener("click", () => {
            chatBox.scrollTo({ top: 0, behavior: "smooth" });
        });
    }

    // Initialize Bot Avatar Animator
    botAvatarAnimator = new BotAvatarAnimator("botHeaderAvatar");

    // Proximity animation for chatToggle
    if (toggleBtn) {
        document.addEventListener("mousemove", (e) => {
            const rect = toggleBtn.getBoundingClientRect();
            const toggleX = rect.left + rect.width / 2;
            const toggleY = rect.top + rect.height / 2;
            const dist = Math.hypot(e.clientX - toggleX, e.clientY - toggleY);

            // Proximity threshold: 150 pixels
            if (dist < 150) {
                if (!toggleBtn.classList.contains("animating")) {
                    toggleBtn.classList.add("animating");
                    if (!botToggleAnimator) {
                        botToggleAnimator = new BotAvatarAnimator("chatToggle");
                    } else {
                        botToggleAnimator.startCycleLoop();
                    }
                }
            } else {
                if (toggleBtn.classList.contains("animating")) {
                    if (botToggleAnimator) {
                        botToggleAnimator.clearAnimation();
                        botToggleAnimator.setFrame(0);
                    }
                    toggleBtn.classList.remove("animating");
                    
                    // Trigger random movement for a moment when logo reappears
                    const logo = document.getElementById("chatToggleLogo");
                    if (logo) {
                        logo.classList.remove("jiggle");
                        void logo.offsetWidth; // Force reflow
                        logo.classList.add("jiggle");
                    }
                }
            }
        });
    }

    // Clean up jiggle class after animation ends to allow re-triggering
    const logoEl = document.getElementById("chatToggleLogo");
    if (logoEl) {
        logoEl.addEventListener("animationend", () => {
            logoEl.classList.remove("jiggle");
        });
        
        // Trigger initial random movement on load
        logoEl.classList.add("jiggle");
        
        // Periodically trigger random movement (every 7 seconds) if not animating
        setInterval(() => {
            if (toggleBtn && !toggleBtn.classList.contains("animating") && !logoEl.classList.contains("jiggle")) {
                logoEl.classList.add("jiggle");
            }
        }, 7000);
    }

    // Fetch dynamic suggestions
    fetchSuggestions();

    toggleBtn?.addEventListener("click", () => {
        chatContainer.classList.toggle("show");
        const tooltip = document.getElementById("chatTooltip");
        if (tooltip) {
            if (chatContainer.classList.contains("show")) {
                tooltip.classList.add("hidden");
                // Refresh location dynamically on open
                initLocationWidget();
                setTimeout(() => {
                    botAvatarAnimator?.triggerWave();
                    if (toggleBtn.classList.contains("animating")) {
                        botToggleAnimator?.triggerWave();
                    }
                }, 300);
            } else {
                tooltip.classList.remove("hidden");
            }
        }
    });
    closeBtn?.addEventListener("click", () => {
        chatContainer.classList.remove("show");
        const tooltip = document.getElementById("chatTooltip");
        if (tooltip) {
            tooltip.classList.remove("hidden");
        }
        window.closeScreen();
    });
    startTicker();
    updateAlertsTicker();
    setInterval(updateAlertsTicker, 60000);

    const resetChatBtn = document.getElementById("resetChat");
    resetChatBtn?.addEventListener("click", () => {
        if (confirm("Are you sure you want to reset the chat? This will clear your conversation history.")) {
            localStorage.removeItem("cmrl_session_id");
            window.location.reload();
        }
    });

    const clearChatBtn = document.getElementById("clearChatBtn");
    clearChatBtn?.addEventListener("click", () => {
        clearChatBtn.classList.add("open-trash");
        // Give a short delay to let the animation start before blocking with confirm dialog
        setTimeout(() => {
            if (confirm("Are you sure you want to clear the chat messages?")) {
                const msgs = chatBox.querySelectorAll(".user-msg, .bot-msg");
                msgs.forEach(m => m.remove());
                if (clearChatBtn) clearChatBtn.style.display = "none";
            }
            clearChatBtn.classList.remove("open-trash");
        }, 150);
    });
    sendBtn.addEventListener("click", handleMessage);
    userInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") handleMessage();
    });

    // NCMC Modal Close handlers
    const ncmcModal = document.getElementById("ncmcModal");
    const closeNCMCModal = document.getElementById("closeNCMCModal");
    closeNCMCModal?.addEventListener("click", () => {
        if (ncmcModal) ncmcModal.classList.remove("active");
    });
    ncmcModal?.addEventListener("click", (e) => {
        if (e.target === ncmcModal) {
            ncmcModal.classList.remove("active");
        }
    });

    const modalCloseBtn = document.getElementById("modalCloseBtn");
    const modalOverlay = document.getElementById("chatbotModalOverlay");
    modalCloseBtn?.addEventListener("click", closeModal);
    modalOverlay?.addEventListener("click", (e) => {
        if (e.target === modalOverlay) closeModal();
    });

    // =========================================================================
    // 🎤 PRODUCTION-GRADE CROSS-PLATFORM VOICE INPUT SYSTEM
    // =========================================================================
    const micBtn = document.getElementById("micBtn");
    if (micBtn) {
        let mediaRecorder = null;
        let audioChunks = [];
        let isRecording = false;
        let audioContext = null;
        let analyser = null;
        let microphoneStream = null;
        let silenceTimer = null;
        let maxDurationTimer = null;
        let countdownInterval = null;
        let checkAudioInterval = null;
        let animationFrameId = null;
        let recordingTimerInterval = null;

        const stopRecBtn = document.getElementById("stopRecBtn");
        if (stopRecBtn) {
            stopRecBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                if (isRecording) {
                    userInput.placeholder = "Recording stopped";
                    cleanupRecording();
                }
            });
        }

        const MAX_DURATION_MS = 30000; // 30 seconds
        const SILENCE_THRESHOLD = 0.02; // Configurable RMS threshold for speech
        const SILENCE_DURATION_MS = 1500; // 1.5 seconds of silence stops recording

        function cleanupRecording() {
            // Stop media recorder
            if (mediaRecorder && mediaRecorder.state !== "inactive") {
                try { mediaRecorder.stop(); } catch (e) { }
            }

            // Stop all tracks to release hardware microphone
            if (microphoneStream) {
                microphoneStream.getTracks().forEach(track => track.stop());
                microphoneStream = null;
            }

            // Close AudioContext
            if (audioContext && audioContext.state !== "closed") {
                try { audioContext.close(); } catch (e) { }
                audioContext = null;
            }

            // Clear all timers
            clearTimeout(silenceTimer);
            clearTimeout(maxDurationTimer);
            clearInterval(countdownInterval);
            clearInterval(checkAudioInterval);
            clearInterval(recordingTimerInterval);
            if (animationFrameId) cancelAnimationFrame(animationFrameId);

            silenceTimer = null;
            maxDurationTimer = null;
            countdownInterval = null;
            checkAudioInterval = null;
            recordingTimerInterval = null;
            animationFrameId = null;

            isRecording = false;

            // Reset UI
            micBtn.classList.remove("recording");
            micBtn.style.animation = "";

            const overlay = document.getElementById("recordingHelixOverlay");
            if (overlay) overlay.style.display = "none";
        }

        async function processAudioChunks(chunks, stopReason) {
            if (chunks.length === 0) {
                userInput.placeholder = "No speech detected";
                setTimeout(() => { userInput.placeholder = "Type a message..."; }, 2000);
                return;
            }

            const audioBlob = new Blob(chunks, { type: mediaRecorder.mimeType || "audio/webm" });
            const reader = new FileReader();
            reader.readAsDataURL(audioBlob);
            reader.onloadend = async function () {
                const base64data = reader.result;
                userInput.placeholder = "Processing speech...";
                try {
                    let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
                    let response = await fetch(baseUrl + "/api/transcribe", {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Bypass-Tunnel-Reminder": "true"
                        },
                        body: JSON.stringify({ audio: base64data })
                    });
                    if (response.ok) {
                        let data = await response.json();
                        if (data.text && data.text.trim().length > 0) {
                            userInput.value = data.text;
                            userInput.focus(); // Enable user to edit
                        } else {
                            userInput.placeholder = "No speech detected";
                            setTimeout(() => { userInput.placeholder = "Type a message..."; }, 2000);
                        }
                    } else {
                        console.error("Transcription failed");
                        userInput.placeholder = "Recording failed. Try again.";
                        setTimeout(() => { userInput.placeholder = "Type a message..."; }, 2000);
                    }
                } catch (e) {
                    console.error("Error transcribing audio:", e);
                    userInput.placeholder = "Network error. Try again.";
                    setTimeout(() => { userInput.placeholder = "Type a message..."; }, 2000);
                }

                // Final restore
                if (userInput.placeholder === "Processing speech...") {
                    userInput.placeholder = "Type a message...";
                }
            };
        }

        function getSupportedMimeType() {
            const types = [
                "audio/webm",
                "audio/mp4",
                "audio/ogg",
                "audio/wav"
            ];
            for (let t of types) {
                if (MediaRecorder.isTypeSupported(t)) return t;
            }
            return ""; // fallback to default
        }

        let secureUrl = null;

        // Fetch config to get secure URL
        let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
        fetch(baseUrl + "/api/config", { headers: { "Bypass-Tunnel-Reminder": "true" } })
            .then(res => res.json())
            .then(data => {
                if (data.secure_url) secureUrl = data.secure_url;
            })
            .catch(e => console.error("Could not fetch config:", e));

        const secureModal = document.getElementById("secureContextModal");
        const secureRedirectBtn = document.getElementById("secureRedirectBtn");

        function showSecureModal() {
            if (secureModal) secureModal.classList.add("active");
            if (secureRedirectBtn) {
                secureRedirectBtn.onclick = () => {
                    if (secureUrl) {
                        window.location.href = secureUrl;
                    } else {
                        alert("Secure URL not available yet. Please make sure Ngrok is running.");
                    }
                };
            }
        }

        if (!window.isSecureContext) {
            // Show modal automatically if insecure
            setTimeout(() => { showSecureModal(); }, 1000);

            micBtn.addEventListener("click", () => {
                showSecureModal();
            });
            console.warn("Audio features disabled: Not in a Secure Context.");
        } else if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            micBtn.addEventListener("click", async function () {
                if (isRecording) {
                    // Manual Stop
                    userInput.placeholder = "Recording stopped";
                    cleanupRecording();
                    return;
                }

                try {
                    // Start Recording Flow
                    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                    microphoneStream = stream;

                    const mimeType = getSupportedMimeType();
                    const options = mimeType ? { mimeType: mimeType } : {};
                    mediaRecorder = new MediaRecorder(stream, options);

                    audioChunks = [];
                    isRecording = true;

                    // UI Updates
                    micBtn.classList.add("recording");

                    const overlay = document.getElementById("recordingHelixOverlay");
                    if (overlay) {
                        overlay.style.display = "flex";
                    }
                    let secondsElapsed = 0;
                    const timerEl = document.getElementById("recordingTimer");
                    if (timerEl) timerEl.innerText = "00:00";
                    recordingTimerInterval = setInterval(() => {
                        secondsElapsed++;
                        const mins = Math.floor(secondsElapsed / 60).toString().padStart(2, '0');
                        const secs = (secondsElapsed % 60).toString().padStart(2, '0');
                        if (timerEl) timerEl.innerText = `${mins}:${secs}`;
                    }, 1000);

                    let timeLeft = 30;
                    userInput.placeholder = `Listening... (${timeLeft}s)`;
                    countdownInterval = setInterval(() => {
                        timeLeft--;
                        if (timeLeft > 0 && isRecording) {
                            userInput.placeholder = `Listening... (${timeLeft}s)`;
                        }
                    }, 1000);

                    // Web Audio API for Silence Detection
                    const AudioContext = window.AudioContext || window.webkitAudioContext;
                    audioContext = new AudioContext();

                    // Safari requires resuming AudioContext on user gesture
                    if (audioContext.state === "suspended") {
                        await audioContext.resume();
                    }

                    // Clone stream for Safari compatibility (prevents MediaRecorder from getting muted)
                    const audioContextStream = stream.clone();
                    const source = audioContext.createMediaStreamSource(audioContextStream);
                    analyser = audioContext.createAnalyser();
                    analyser.fftSize = 256;
                    source.connect(analyser);

                    const bufferLength = analyser.frequencyBinCount;
                    const dataArray = new Uint8Array(bufferLength);

                    let lastSpeechTime = Date.now();
                    let phase = 0;

                    function checkAudioLevel() {
                        if (!isRecording) return;

                        analyser.getByteTimeDomainData(dataArray);
                        let sumSquares = 0;
                        for (let i = 0; i < bufferLength; i++) {
                            let normalized = (dataArray[i] / 128.0) - 1.0;
                            sumSquares += normalized * normalized;
                        }
                        let rms = Math.sqrt(sumSquares / bufferLength);

                        if (rms > SILENCE_THRESHOLD) {
                            lastSpeechTime = Date.now(); // Reset silence timer
                        }

                        // Get canvas context and draw the double helix structure
                        const canvas = document.getElementById("helixCanvas");
                        if (canvas) {
                            const ctx = canvas.getContext("2d");
                            if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
                                canvas.width = canvas.clientWidth;
                                canvas.height = canvas.clientHeight;
                            }
                            
                            ctx.clearRect(0, 0, canvas.width, canvas.height);
                            const width = canvas.width;
                            const height = canvas.height;
                            const centerY = height / 2;
                            
                            // Map volume level to amplitude
                            const baseAmplitude = 3.5;
                            const dynamicAmplitude = Math.min(rms * 90, 11);
                            const amplitude = baseAmplitude + dynamicAmplitude;
                            
                            // 1. Draw Grey Wave
                            ctx.beginPath();
                            ctx.lineWidth = 2.5;
                            ctx.strokeStyle = "#94a3b8"; // Grey
                            for (let x = 0; x < width; x++) {
                                const y = centerY + Math.sin(x * 0.08 + phase) * amplitude;
                                if (x === 0) ctx.moveTo(x, y);
                                else ctx.lineTo(x, y);
                            }
                            ctx.stroke();
                            
                            // 2. Draw Violet Wave (180 degrees phase shift)
                            ctx.beginPath();
                            ctx.lineWidth = 2.5;
                            ctx.strokeStyle = "#8b5cf6"; // Violet
                            for (let x = 0; x < width; x++) {
                                const y = centerY + Math.sin(x * 0.08 + phase + Math.PI) * amplitude;
                                if (x === 0) ctx.moveTo(x, y);
                                else ctx.lineTo(x, y);
                            }
                            ctx.stroke();
                            
                            // 3. Draw connecting rungs (vertical bars) to create helix structure
                            ctx.beginPath();
                            ctx.lineWidth = 1;
                            ctx.strokeStyle = "rgba(139, 92, 246, 0.25)";
                            for (let x = 6; x < width; x += 12) {
                                const y1 = centerY + Math.sin(x * 0.08 + phase) * amplitude;
                                const y2 = centerY + Math.sin(x * 0.08 + phase + Math.PI) * amplitude;
                                ctx.moveTo(x, y1);
                                ctx.lineTo(x, y2);
                            }
                            ctx.stroke();
                            
                            phase += 0.12; // Speed of rotation
                        }

                        if (Date.now() - lastSpeechTime > SILENCE_DURATION_MS) {
                            userInput.placeholder = "Recording stopped automatically";
                            cleanupRecording();
                            return; // Stop checking
                        }

                        animationFrameId = requestAnimationFrame(checkAudioLevel);
                    }

                    // Start silence detection loop
                    checkAudioLevel();

                    // Max Duration Timeout
                    maxDurationTimer = setTimeout(() => {
                        if (isRecording) {
                            userInput.placeholder = "Recording stopped automatically";
                            cleanupRecording();
                        }
                    }, MAX_DURATION_MS);

                    // MediaRecorder Events
                    mediaRecorder.addEventListener("dataavailable", event => {
                        if (event.data.size > 0) {
                            audioChunks.push(event.data);
                        }
                    });

                    mediaRecorder.addEventListener("stop", () => {
                        processAudioChunks([...audioChunks], "stopped");
                    });

                    // Start capturing (without timeslice to prevent macOS Safari issues)
                    mediaRecorder.start();

                } catch (e) {
                    console.error("Microphone initialization failed:", e);
                    if (e.name === "NotAllowedError" || e.name === "PermissionDeniedError") {
                        alert("Microphone access is denied. Please allow it in your browser settings.");
                    } else if (e.name === "NotFoundError" || e.name === "DevicesNotFoundError") {
                        alert("No microphone found on this device.");
                    } else if (e.name === "NotReadableError" || e.name === "TrackStartError") {
                        alert("Your microphone is already in use by another application. Please close it and try again.");
                    } else {
                        alert("Failed to start recording. Your browser may not support this feature.");
                    }
                    cleanupRecording();
                }
            });
        } else {
            micBtn.addEventListener("click", () => {
                showSecureModal();
            });
            console.warn("MediaDevices API not supported in this browser.");
        }
    }
}

const metroData = {
    route: [
        "Wimco Nagar Depot", "Wimco Nagar", "Thiruvottriyur", "Thiruvottriyur Theradi",
        "Kaladipet", "Tollgate", "Tondiarpet", "New Washermanpet",
        "Sir Theagaraya College", "Washermenpet", "Mannadi", "High Court",
        "MGR Central", "Government Estate", "LIC", "Thousand Lights",
        "AG DMS", "Teynampet", "Nandanam", "Saidapet", "Little Mount",
        "Guindy", "Arignar Anna Alandur", "Nanganallur Road",
        "Meenambakkam", "Chennai International Airport"
    ],

    fare: {},
    duration: {
        "wimco nagar depot-Airport": 64,
        "wimco nagar depot-Meenambakkam": 60,
        "wimco nagar depot-OTA-Nanganallur Road": 56,
        "wimco nagar depot-Alandur": 54,
        "wimco nagar depot-Guindy": 51,
        "wimco nagar depot-Little mount": 48,
        "wimco nagar depot-Saidapet": 46,
        "wimco nagar depot-Nandanam": 42,
        "wimco nagar depot-Teynampet": 41,
        "wimco nagar depot-AG-DMS": 39,
        "wimco nagar depot-Thousand Lights": 35,
        "wimco nagar depot-LIC": 33,
        "wimco nagar depot-Government estate": 31,
        "wimco nagar depot-Central": 27,
        "wimco nagar depot-High Court": 24,
        "wimco nagar depot-Mannadi": 22,
        "wimco nagar depot-Washermenpet": 19,
        "wimco nagar depot-Theagaraya College": 17,
        "wimco nagar depot-Tondiarpet": 15,
        "wimco nagar depot-new washermenpet": 12,
        "wimco nagar depot-tollgate": 10,
        "wimco nagar depot-kaladipet": 9,
        "wimco nagar depot-tiruvottiyur theradi": 11,
        "wimco nagar depot-tiruvottiyur": 4,
        "wimco nagar depot-Wimco Nagar": 2
    },
    distance: {
        "wimco nagar depot-Airport": 31.3,
        "wimco nagar depot-Meenambakkam": 29.74,
        "wimco nagar depot-OTA-Nanganallur Road": 27.41,
        "wimco nagar depot-Alandur": 26.35,
        "wimco nagar depot-Guindy": 24.92,
        "wimco nagar depot-Little mount": 23.6,
        "wimco nagar depot-Saidapet": 22.37,
        "wimco nagar depot-Nandanam": 20.73,
        "wimco nagar depot-Teynampet": 19.84,
        "wimco nagar depot-AG-DMS": 18.93,
        "wimco nagar depot-Thousand Lights": 17.02,
        "wimco nagar depot-LIC": 15.96,
        "wimco nagar depot-Government estate": 15.02,
        "wimco nagar depot-Central": 13,
        "wimco nagar depot-High Court": 11.54,
        "wimco nagar depot-Mannadi": 10.62,
        "wimco nagar depot-Washermenpet": 8.97,
        "wimco nagar depot-Theagaraya College": 7.92,
        "wimco nagar depot-Tondiarpet": 6,
        "wimco nagar depot-new washermenpet": 5.74,
        "wimco nagar depot-tollgate": 4.69,
        "wimco nagar depot-kaladipet": 3.78,
        "wimco nagar depot-tiruvottiyur theradi": 2.73,
        "wimco nagar depot-tiruvottiyur": 1.37,
        "wimco nagar depot-Wimco Nagar": 0.51
    }
};

function normalizeStation(name) {
    if (!name) return "";
    let n = name.toUpperCase().trim();
    n = n.replace(/PURATCHI THALAIVAR DR\.M\.G\.RAMACHANDRAN /g, "");
    n = n.replace(/PURATCHI THALAIVAR DR\.M\.G\.RAMACHANDRA N /g, "");
    n = n.replace(/PURATCHI THALAIVI DR\.J\.JAYALALITHA /g, "");
    n = n.replace(/ARIGNAR ANNA /g, "");
    n = n.replace(/MGR /g, "");
    n = n.replace(/ METRO/g, "");
    n = n.replace(/ STATION/g, "");
    n = n.replace(/[\.\s]/g, "");
    return n;
}

const stations = [
    { name: "Wimco Nagar Depot", full: "Wimco Nagar Depot", phone: "04423792100", address: "Tiruvottiyur 600057" },
    { name: "Wimco Nagar", full: "Wimco Nagar Metro", phone: "04423792098", address: "Chennai 600019" },
    { name: "Thiruvottriyur", full: "Thiruvottriyur Metro", phone: "04423792097", address: "Chennai 600019" },
    { name: "Thiruvottriyur Theradi", full: "Thiruvottriyur Theradi Metro", phone: "04423792096", address: "Chennai 600019" },
    { name: "Kaladipet", full: "Kaladipet Metro", phone: "04423792000", address: "Chennai 600019" },
    { name: "Tollgate", full: "Tollgate Metro", phone: "04423792094", address: "Tondiarpet 600081" },
    { name: "Tondiarpet", full: "Tondiarpet Metro", phone: "04423792092", address: "Chennai 600081" },
    { name: "New Washermanpet", full: "New Washermanpet Metro", phone: "04423792093", address: "Chennai 600081" },
    { name: "Sir Theagaraya College", full: "Sir Theagaraya College Metro", phone: "04423792091", address: "Chennai 600021" },
    { name: "Washermenpet", full: "Washermanpet Metro", phone: "04423792047", address: "Chennai 600021" },
    { name: "Mannadi", full: "Mannadi Metro", phone: "04423792046", address: "Chennai 600001" },
    { name: "High Court", full: "High Court Metro", phone: "04423792045", address: "Parrys, Chennai" },
    { name: "MGR Central", full: "Puratchi Thalaivar Dr. M.G. Ramachandran Central", phone: "04423792267", address: "Periamet, Chennai" },
    { name: "Central", full: "Puratchi Thalaivar Dr. M.G. Ramachandran Central", phone: "04423792267", address: "Periamet, Chennai" },
    { name: "Government Estate", full: "Government Estate Metro", phone: "04423792044", address: "Chennai 600002" },
    { name: "LIC", full: "LIC Metro", phone: "04423792043", address: "Chennai 600002" },
    { name: "Thousand Lights", full: "Thousand Lights Metro", phone: "04423792041", address: "Royapettah 600014" },
    { name: "AG DMS", full: "AG-DMS Metro", phone: "04423792040", address: "Teynampet 600018" },
    { name: "AG-DMS", full: "AG-DMS Metro", phone: "04423792040", address: "Teynampet 600018" },
    { name: "Teynampet", full: "Teynampet Metro", phone: "04423792039", address: "Chennai 600018" },
    { name: "Nandanam", full: "Nandanam Metro", phone: "04424378000", address: "Chennai 600035" },
    { name: "Saidapet", full: "Saidapet Metro", phone: "04423792137", address: "Chennai 600015" },
    { name: "Little Mount", full: "Little Mount Metro", phone: "04423792036", address: "Chennai 600015" },
    { name: "Guindy", full: "Guindy Metro", phone: "04423792035", address: "Chennai 600032" },
    { name: "Arignar Anna Alandur", full: "Arignar Anna Alandur Metro", phone: "04423792220", address: "Chennai 600016" },
    { name: "Alandur", full: "Arignar Anna Alandur Metro", phone: "04423792220", address: "Chennai 600016" },
    { name: "Nanganallur Road", full: "Nanganallur Road Metro", phone: "04423792030", address: "Chennai 600016" },
    { name: "Meenambakkam", full: "Meenambakkam Metro", phone: "04423792032", address: "Chennai 600016" },
    { name: "Chennai International Airport", full: "Chennai Airport Metro", phone: "04423792031", address: "Chennai 600016" },
    { name: "Airport", full: "Chennai Airport Metro", phone: "04423792031", address: "Chennai 600016" },
    { name: "Egmore", full: "Egmore Metro", phone: "04423792266", address: "Egmore, Chennai 600008" },
    { name: "Nehru Park", full: "Nehru Park Metro", phone: "04423792265", address: "Chetpet, Chennai 600031" },
    { name: "Kilpauk", full: "Kilpauk Metro", phone: "04423792264", address: "Kilpauk, Chennai 600010" },
    { name: "Pachaiyappa's College", full: "Pachaiyappa's College Metro", phone: "04423792263", address: "Shenoy Nagar, Chennai 600030" },
    { name: "Shenoy Nagar", full: "Shenoy Nagar Metro", phone: "04423792262", address: "Chennai 600030" },
    { name: "Anna Nagar East", full: "Anna Nagar East Metro", phone: "04423792261", address: "Chennai 600102" },
    { name: "Anna Nagar Tower", full: "Anna Nagar Tower Metro", phone: "04423792160", address: "Chennai 600040" },
    { name: "Thirumangalam", full: "Thirumangalam Metro", phone: "04423792159", address: "Anna Nagar, Chennai 600040" },
    { name: "Koyambedu", full: "Koyambedu Metro", phone: "04423792280", address: "Chennai 600107" },
    { name: "CMBT", full: "Puratchi Thalaivi Dr. J. Jayalalithaa CMBT", phone: "04423792270", address: "Chennai 600107" },
    { name: "Arumbakkam", full: "Arumbakkam Metro", phone: "04423792260", address: "Chennai 600026" },
    { name: "Vadapalani", full: "Vadapalani Metro", phone: "04423792250", address: "Chennai 600026" },
    { name: "Ashok Nagar", full: "Ashok Nagar Metro", phone: "04423792240", address: "Chennai 600083" },
    { name: "Ekkattuthangal", full: "Ekkattuthangal Metro", phone: "04423792230", address: "Guindy 600032" },
    { name: "St. Thomas Mount", full: "St. Thomas Mount Metro", phone: "04423792051", address: "Alandur 600016" }
];
const data = [
    { routeNo: "S51", from: "Koyambedu Metro", via: "Nerkundram, Mogappair West", to: "Nolambur Sakthi Nagar", minibuses: 2 },
    { routeNo: "S60", from: "CMBT Metro", via: "Koyambedu Metro Station", to: "Maduravoyal Erikarai", minibuses: 2 },
    { routeNo: "S70K", from: "Thirumangalam Metro", via: "Anna Nagar West Depot", to: "Korattur Water Canal", minibuses: 2 },
    { routeNo: "S82", from: "Alandur Metro", via: "Nanganallur Road", to: "Madipakkam Bus Stand", minibuses: 1 },
    { routeNo: "S83", from: "Alandur Metro", via: "Adambakkam, Velachery MRTS", to: "Gurunanak College", minibuses: 2 },
    { routeNo: "S84", from: "Alandur Metro", via: "DLF", to: "Porur Junction", minibuses: 2 },
    { routeNo: "S69", from: "Airport Metro", via: "Pammal", to: "Kundrathur Bus Stand", minibuses: 3 },
    { routeNo: "S56", from: "Wimco Nagar Metro", via: "Jothi Nagar", to: "Manali", minibuses: 2 },
    { routeNo: "S97", from: "Guindy Metro", via: "Phoenix Mall", to: "Velachery Bus Stand", minibuses: 2 },
    { routeNo: "S98", from: "Little Mount Metro", via: "Anna University", to: "Taramani", minibuses: 2 },
    { routeNo: "S100", from: "Airport Metro", via: "Pallavaram, Chrompet", to: "Tambaram East", minibuses: 2 }
];
const images = [
    "https://chennaimetrorail.org/wp-content/uploads/2023/12/cmrl-1.jpg",
    "https://chennaimetrorail.org/wp-content/uploads/2024/03/cmrl-banner.jpg",
    "https://chennaimetrorail.org/wp-content/uploads/2023/12/cmrl-12.jpg",
];
let currentImage = 0;
const slider = document.getElementById("sliderImg");
if (slider) {
    setInterval(() => {
        currentImage++;
        if (currentImage >= images.length) {
            currentImage = 0;
        }
        slider.src = images[currentImage];
    }, 3000);
}
const blueLine = metroData.route;
const greenLine = [
    "MGR Central", "Egmore", "Nehru Park", "Kilpauk",
    "Pachaiyappa's College", "Shenoy Nagar", "Anna Nagar East",
    "Anna Nagar Tower", "Thirumangalam", "Koyambedu",
    "CMBT", "Arumbakkam", "Vadapalani",
    "Ashok Nagar", "Ekkattuthangal", "Arignar Anna Alandur",
    "St. Thomas Mount"
];
const interchange = "Alandur";
const stationCoords = {
    "Wimco Nagar Depot": [13.18341, 80.30854],
    "Wimco Nagar": [13.17913, 80.30719],
    "Thiruvottriyur": [13.1718, 80.3052],
    "Thiruvottriyur Theradi": [13.15987, 80.29983],
    "Kaladipet": [13.1509, 80.2994],
    "Tollgate": [13.1432, 80.2963],
    "New Washermanpet": [13.1343, 80.2929],
    "Tondiarpet": [13.1244, 80.2888],
    "Sir Theagaraya College": [13.1158, 80.2847],
    "Washermenpet": [13.1077, 80.2806],
    "Mannadi": [13.0949, 80.2854],
    "High Court": [13.0873, 80.285],
    "MGR Central": [13.081464, 80.272752],
    "Government Estate": [13.06958, 80.27227],
    "LIC": [13.06451, 80.26589],
    "LIC Metro": [13.06451, 80.26589],
    "Thousand Lights": [13.05814, 80.25715],
    "AG DMS": [13.04468, 80.24797],
    "AG-DMS": [13.04468, 80.24797],
    "Teynampet": [13.0372, 80.2457],
    "Nandanam": [13.03156, 80.24069],
    "Saidapet": [13.02141, 80.22544],
    "Little Mount": [13.01478, 80.2229],
    "Guindy": [13.00926, 80.21319],
    "Arignar Anna Alandur": [13.004202, 80.201471],
    "Nanganallur Road": [12.99984, 80.19398],
    "Meenambakkam": [12.98766, 80.17646],
    "Chennai International Airport": [12.98081, 80.1642],
    "Egmore": [13.07906, 80.26111],
    "Nehru Park": [13.07879, 80.25009],
    "Kilpauk": [13.07754, 80.24287],
    "Pachaiyappa's College": [13.0755, 80.2329],
    "Shenoy Nagar": [13.0788, 80.22509],
    "Anna Nagar East": [13.0846, 80.2194],
    "Anna Nagar Tower": [13.08504, 80.20873],
    "Thirumangalam": [13.08548, 80.20098],
    "Koyambedu": [13.0736, 80.1948],
    "CMBT": [13.0685, 80.2041],
    "Arumbakkam": [13.06222, 80.21167],
    "Vadapalani": [13.0505, 80.21208],
    "Ashok Nagar": [13.03548, 80.21133],
    "Ekkattuthangal": [13.01713, 80.2053],
    "St. Thomas Mount": [12.99472, 80.19889]
};
const human_readable_map = {};
[...blueLine, ...greenLine].forEach(st => {
    let norm = st.toUpperCase()
        .replace(/PURATCHI THALAIVAR DR\.?M\.?G\.?RAMACHANDRA?N?\s+/g, "")
        .replace(/PURATCHI THALAIVI DR\.?J\.?JAYALALITHA\s+/g, "")
        .replace(/ARIGNAR ANNA\s+/g, "")
        .replace(/MGR\s+/g, "")
        .replace(/\s*METRO/g, "")
        .replace(/\s*STATION/g, "")
        .replace(/\(.*?\)/g, "")
        .replace(/⇄/g, "")
        .replace(/TERMINUS/g, "")
        .replace(/\./g, "")
        .replace(/'/g, "")
        .replace(/\s+/g, "")
        .replace(/-/g, "")
        .trim();
    if (norm === "AIRPORT") norm = "CHENNAIINTERNATIONALAIRPORT";
    if (norm === "THOUSANDLIGHT") norm = "THOUSANDLIGHTS";
    if (norm === "WASHERMENPET") norm = "WASHERMANPET";
    if (norm === "NEWWASHERMENPET") norm = "NEWWASHERMANPET";
    if (norm === "THIRUVOTRIYUR") norm = "THIRUVOTTRIYUR";
    if (norm === "THIRUVOTRIYURTHEREDI") norm = "THIRUVOTTRIYURTHERADI";
    if (norm === "PACHIAPPASCOLLEGE") norm = "PACHAIYAPPASCOLLEGE";
    if (norm === "THYAGARAYACOLLEGE") norm = "SIRTHEAGARAYACOLLEGE";
    if (norm === "AGDMS") norm = "AGDMS";

    human_readable_map[norm] = st;
});
let chatBox, chatContainer, toggleBtn, closeBtn, sendBtn, userInput, botAvatarAnimator, botToggleAnimator;
let mode = "";
let currentUser = null;
let ncmcStep = "";

// selectOption and addOptions are defined as window.* functions below

function getLevenshteinDistance(a, b) {
    const matrix = [];
    for (let i = 0; i <= b.length; i++) {
        matrix[i] = [i];
    }
    for (let j = 0; j <= a.length; j++) {
        matrix[0][j] = j;
    }
    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1, // substitution
                    matrix[i][j - 1] + 1,     // insertion
                    matrix[i - 1][j] + 1      // deletion
                );
            }
        }
    }
    return matrix[b.length][a.length];
}

function getSimilarity(s1, s2) {
    let longer = s1;
    let shorter = s2;
    if (s1.length < s2.length) {
        longer = s2;
        shorter = s1;
    }
    const longerLength = longer.length;
    if (longerLength === 0) {
        return 1.0;
    }
    return (longerLength - getLevenshteinDistance(longer, shorter)) / parseFloat(longerLength);
}

function checkSubsequence(shortStr, longStr) {
    let i = 0, j = 0;
    while (i < shortStr.length && j < longStr.length) {
        if (shortStr[i] === longStr[j]) {
            i++;
        }
        j++;
    }
    return i === shortStr.length;
}

function findFuzzyStation(candidate, stations) {
    if (!candidate) return "";
    candidate = candidate.toLowerCase().trim();
    if (candidate.length < 2) return "";

    // 0. Direct voice correction map lookup
    const voiceMaps = {
        "coimbat": "Koyambedu",
        "coimbatore": "Koyambedu",
        "cmbt": "CMBT",
        "wendy": "Guindy",
        "guindy": "Guindy",
        "alexander": "Arignar Anna Alandur",
        "alandur": "Arignar Anna Alandur",
        "central": "MGR Central",
        "egmore": "Egmore",
        "airport": "Chennai International Airport"
    };
    for (let key in voiceMaps) {
        if (candidate.includes(key) || key.includes(candidate)) {
            let targetSt = voiceMaps[key];
            if (stations.includes(targetSt)) {
                return targetSt;
            }
        }
    }

    let bestStation = "";
    let bestScore = 0;

    stations.forEach(st => {
        let stLower = st.toLowerCase().replace(/['.]/g, '');
        // 1. Exact or containment match
        if (stLower === candidate || stLower.includes(candidate) || candidate.includes(stLower)) {
            let score = stLower === candidate ? 1.0 : (Math.min(stLower.length, candidate.length) / Math.max(stLower.length, candidate.length)) * 0.9;
            if (score > bestScore) {
                bestScore = score;
                bestStation = st;
            }
        }
        
        // 2. Levenshtein similarity
        let sim = getSimilarity(candidate, stLower);
        if (sim > bestScore) {
            bestScore = sim;
            bestStation = st;
        }

        // 3. Subsequence matching
        let stAbbr = stLower.replace(/[^a-z]/g, '');
        if (stAbbr.length >= 3) {
            let matchesAbbr = checkSubsequence(stAbbr, candidate) || checkSubsequence(candidate, stAbbr);
            if (matchesAbbr) {
                let score = 0.75;
                if (score > bestScore) {
                    bestScore = score;
                    bestStation = st;
                }
            }
        }
    });

    if (bestScore >= 0.5) {
        return bestStation;
    }
    return "";
}

function extractFromAndTo(msg) {
    const allStations = [
        ...new Set([
            ...blueLine,
            ...greenLine
        ])
    ];

    let fromSt = "";
    let toSt = "";
    let cleanMsg = msg.toLowerCase().replace(/['.]/g, '').trim();

    let fromIdx = cleanMsg.indexOf("from ");
    let toIdx = cleanMsg.indexOf("to ");
    
    let sourceCandidate = "";
    let destCandidate = "";
    
    if (fromIdx !== -1 && toIdx !== -1) {
        if (fromIdx < toIdx) {
            sourceCandidate = cleanMsg.substring(fromIdx + 5, toIdx).trim();
            destCandidate = cleanMsg.substring(toIdx + 3).trim();
        } else {
            destCandidate = cleanMsg.substring(toIdx + 3, fromIdx).trim();
            sourceCandidate = cleanMsg.substring(fromIdx + 5).trim();
        }
    } else if (fromIdx !== -1) {
        sourceCandidate = cleanMsg.substring(fromIdx + 5).trim();
    } else if (toIdx !== -1) {
        destCandidate = cleanMsg.substring(toIdx + 3).trim();
    }

    // Clean stop words or verbs from the candidates
    const verbsAndStops = ["book", "a", "ticket", "want", "go", "travel", "journey", "planner", "plan", "metro"];
    verbsAndStops.forEach(word => {
        sourceCandidate = sourceCandidate.replace(new RegExp(`\\b${word}\\b`, 'g'), '').trim();
        destCandidate = destCandidate.replace(new RegExp(`\\b${word}\\b`, 'g'), '').trim();
    });

    if (sourceCandidate) {
        fromSt = findFuzzyStation(sourceCandidate, allStations);
    }
    if (destCandidate) {
        toSt = findFuzzyStation(destCandidate, allStations);
    }

    // Fallback: If fuzzy matching didn't yield results, use substring scanner
    if (!fromSt || !toSt) {
        let foundStations = [];
        allStations.forEach(st => {
            let stLower = st.toLowerCase().replace(/['.]/g, '');
            let idx = cleanMsg.indexOf(stLower);
            if (idx !== -1) {
                foundStations.push({ name: st, index: idx });
            }
        });

        if (foundStations.length > 0) {
            if (fromIdx !== -1 && toIdx !== -1) {
                foundStations.forEach(fs => {
                    if (fs.index > fromIdx && (fromIdx > toIdx || fs.index < toIdx)) {
                        if (!fromSt) fromSt = fs.name;
                    } else if (fs.index > toIdx && (toIdx > fromIdx || fs.index < fromIdx)) {
                        if (!toSt) toSt = fs.name;
                    }
                });
            }
            if (!fromSt || !toSt) {
                foundStations.sort((a, b) => a.index - b.index);
                if (foundStations.length >= 2) {
                    if (!fromSt) fromSt = foundStations[0].name;
                    if (!toSt) toSt = foundStations[1].name;
                } else if (foundStations.length === 1) {
                    if (toIdx !== -1 && foundStations[0].index > toIdx) {
                        if (!toSt) toSt = foundStations[0].name;
                    } else {
                        if (!fromSt) fromSt = foundStations[0].name;
                    }
                }
            }
        }
    }

    return { fromSt, toSt };
}

function processBot(message) {
    let msg = message.toLowerCase().trim();

    // Reset / Back command
    if (msg === "back" || msg === "menu" || msg === "exit") {
        mode = "";
        currentUser = null;
        addMessage("↩️ Back to main menu.", "bot");
        addOptions();
        return;
    }

    // NCMC Flow
    if (mode === "ncmc") {
        if (!currentUser) {
            if (users[msg]) {
                currentUser = msg;
                showNCMCResult();
            } else {
                addMessage("❌ No user found. Enter valid mobile number.", "bot");
            }
            return;
        }
        showNCMCResult();
        return;
    }

    // Basic Greetings
    if (msg === "hi" || msg === "hello" || msg === "hey") {
        let existingMenu = document.querySelector(".menu-grid");
        if (!existingMenu) {
            addMessage("👋 Hi! I am CMRL Metro Bot 🚇. Please choose an option below.", "bot");
            addOptions();
        } else {
            addMessage("👋 Hello! How can I help you?", "bot");
        }
        return;
    }

    // Trigger UI Components from Suggestions/Text
    if (msg.includes("check fare") || msg.includes("fare calculator")) {
        showFareCalculator();
        return;
    }

    if (msg.includes("plan journey") || msg.includes("trip planner") || msg.includes("book ticket") || msg.includes("book a ticket")) {
        const { fromSt, toSt } = extractFromAndTo(msg);
        showTripPlannerUI(fromSt, toSt);
        return;
    }

    if (msg.includes("find exit") || msg.includes("stations") || msg.includes("timing") || msg.includes("schedule")) {
        showTiming();
        return;
    }

    if (msg.includes("ncmc")) {
        selectOption("ncmc");
        return;
    }

    if (msg.includes("parking")) {
        showParkingUI();
        return;
    }

    if (msg.includes("live status") || msg.includes("live train") || msg.includes("train status")) {
        showLiveStatusUI();
        return;
    }

    // Fallback to Groq AI
    askGroq(message);
}

// =========================================================================
// 🚀 UPGRADED LOW-LATENCY TEXT GENERATOR AND AI AUDIO HOOK
// =========================================================================
async function askGroq(userMessage) {
    const suggestionsGrid = document.getElementById("suggestionsGrid");
    if (suggestionsGrid) suggestionsGrid.style.display = "none";

    let typingDiv = document.createElement("div");
    typingDiv.className = "bot-msg groq-typing";
    typingDiv.innerHTML = `<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>`;
    chatBox.appendChild(typingDiv);
    chatBox.scrollTop = chatBox.scrollHeight;

    // Start talking animation
    botAvatarAnimator?.startTalking();
    botToggleAnimator?.startTalking();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
        controller.abort();
    }, 15000);

    try {
        let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
        const requestBody = {
            message: userMessage,
            session_id: getSessionId()
        };

        const response = await fetch(baseUrl + "/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Bypass-Tunnel-Reminder": "true"
            },
            body: JSON.stringify(requestBody),
            signal: controller.signal
        });

        clearTimeout(timeoutId);
        if (typingDiv.parentNode) chatBox.removeChild(typingDiv);

        if (!response.ok) {
            if (response.status === 429) throw new Error("Too many requests");
            if (response.status >= 500) throw new Error("Backend error");
            throw new Error("Backend error");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let fullReply = "";
        let botDiv = null;

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value);
            const lines = chunk.split("\n");

            for (let line of lines) {
                if (line.startsWith("data: ")) {
                    try {
                        const data = JSON.parse(line.substring(6));

                        if (data.reply) {
                            fullReply += data.reply;
                            if (!botDiv) {
                                botDiv = addMessage("", "bot", true);
                            }
                            let cleanReply = fullReply.replace("[SHOW_HELP_MENU]", "");
                            botDiv.rawText = cleanReply;
                            botDiv.contentSpan.innerHTML = processText(cleanReply);
                            chatBox.scrollTop = chatBox.scrollHeight;
                        } else if (data.action === "nearest_station") {
                            if (typingDiv.parentNode) chatBox.removeChild(typingDiv);
                            findNearestStation();
                        } else if (data.error) {
                            addMessage("⚠️ AI Error: " + data.error, "bot");
                        }
                    } catch (e) { }
                }
            }
        }

        // Stop talking animation
        botAvatarAnimator?.stopTalking();
        botToggleAnimator?.stopTalking();

    } catch (error) {
        clearTimeout(timeoutId);
        if (typingDiv.parentNode) chatBox.removeChild(typingDiv);

        console.error(error);
        let errorMsg = "Network connection lost";
        if (error.name === 'AbortError') errorMsg = "Aborted due to timeout";
        else if (error.message === "Too many requests") errorMsg = "Too many requests";
        else if (error.message.includes("Backend error")) errorMsg = "Backend error";

        addErrorWithRetryMessage(userMessage, errorMsg);
        
        // Stop talking animation
        botAvatarAnimator?.stopTalking();
        botToggleAnimator?.stopTalking();
    }
}

function addErrorWithRetryMessage(userMessage, errorMessage) {
    let errorDiv = document.createElement("div");
    errorDiv.className = "error-retry-container";

    let textSpan = document.createElement("span");
    textSpan.className = "error-retry-text";
    textSpan.innerText = "⚠️ Connection failed: " + errorMessage + ".";
    errorDiv.appendChild(textSpan);

    let retryBtn = document.createElement("button");
    retryBtn.className = "retry-btn";
    retryBtn.innerText = "🔄 Retry";
    retryBtn.onclick = function () {
        errorDiv.remove();
        askGroq(userMessage);
    };
    errorDiv.appendChild(retryBtn);

    chatBox.appendChild(errorDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
}
// =========================================================================

function processText(text) {
    // 1. Extract BOOK_NOW_BUTTONs to avoid them being mangled by urlRegex
    const bookNowMatches = [];
    const bookNowRegex = /BOOK_NOW_BUTTON:(https?:\/\/[^\s]+)/g;
    text = text.replace(bookNowRegex, (match, url) => {
        bookNowMatches.push(url);
        return `__BOOK_NOW_${bookNowMatches.length - 1}__`;
    });

    // Replace newlines with <br> tags to preserve points/lines in HTML
    text = text.replace(/\n/g, "<br>");

    // Convert markdown bold (**text**) to HTML bold (<b>text</b>)
    text = text.replace(/\*\*(.*?)\*\*/g, "<b>$1</b>");

    // Line breaks for numbered steps
    text = text.replace(/(\d+\.)\s/g, "<br>$1 ");

    // Match links and replace them with a specific context button, centered
    const urlRegex = /(?:you can visit:|you can visit|visit:|visit|at:)?\s*(https?:\/\/[a-zA-Z0-9][-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b[-a-zA-Z0-9()@:%_\+.~#?&\/\/=]*)/gi;

    text = text.replace(urlRegex, (match, url) => {
        // Remove trailing punctuation from URL if any
        let cleanUrl = url;
        let trailing = "";
        if (url.endsWith(".") || url.endsWith(",")) {
            cleanUrl = url.slice(0, -1);
            trailing = url.slice(-1);
        }

        let buttonText = "Visit Website";
        let icon = "🔗";
        let lcUrl = cleanUrl.toLowerCase();

        if (lcUrl.includes("tickets") || lcUrl.includes("onlineticket")) {
            buttonText = "Book Tickets";
            icon = "🎟️";
        } else if (lcUrl.includes("parking")) {
            buttonText = "Parking Info";
            icon = "🅿️";
        } else if (lcUrl.includes("lost-and-found") || lcUrl.includes("complaint") && lcUrl.includes("form")) {
            buttonText = "Lost & Found / Complaints";
            icon = "🔍";
        } else if (lcUrl.includes("complaint")) {
            buttonText = "Register Complaint";
            icon = "📝";
        } else if (lcUrl.includes("project-status") || lcUrl.includes("phase-ii")) {
            buttonText = "Project Status";
            icon = "🏗️";
        } else if (lcUrl.includes("wa.me")) {
            buttonText = "WhatsApp Support";
            icon = "💬";
        } else if (lcUrl.includes("paytm") || lcUrl.includes("phonepe") || lcUrl.includes("sbi")) {
            buttonText = "Recharge Card";
            icon = "💳";
        }

        return `<div style="text-align: center; margin: 12px 0;"><a href="${cleanUrl}" target="_blank" class="link-btn" style="display: inline-block; padding: 10px 20px; font-weight: bold;">${icon} ${buttonText}</a></div>${trailing}`;
    });

    // Restore BOOK_NOW_BUTTONs
    text = text.replace(/__BOOK_NOW_(\d+)__/g, (match, index) => {
        let url = bookNowMatches[parseInt(index)];
        return `<div style="text-align: center; margin: 12px 0;">
                    <a href="${url}" target="_blank" class="book-now-btn">
                        🎟️ Book Now
                    </a>
                </div>`;
    });

    // Parse QUICK_REPLY buttons
    const quickReplyRegex = /QUICK_REPLY:([^|]+)\|([^<>\n]+)/g;
    text = text.replace(quickReplyRegex, (match, cmd, label) => {
        return `<button class="quick-reply-btn" onclick="window.sendQuickMessage('${cmd.trim()}')">${label.trim()}</button>`;
    });

    return text;
}

window.sendQuickMessage = function (text) {
    if (!userInput) return;
    userInput.value = text;
    handleMessage();
};

window.callNumber = function (number) {
    if (confirm("Do you want to call " + number + " ?")) {
        window.location.href = "tel:" + number;
    }
};

function addMessage(text, type, showSpeaker = false) {
    let div = document.createElement("div");
    div.className = type === "user" ? "user-msg" : "bot-msg";
    div.rawText = text;

    let contentSpan = document.createElement("span");
    contentSpan.className = "msg-text";
    contentSpan.innerHTML = type === "bot" ? processText(text) : text;
    div.appendChild(contentSpan);
    div.contentSpan = contentSpan;

    if (type === "bot") {
        let controlsDiv = document.createElement("div");
        controlsDiv.className = "msg-controls";

        const isTamilMsg = /[\u0B80-\u0BFF]/.test(text);

        let speaker = document.createElement("div");
        speaker.className = "speaker-icon";
        speaker.innerHTML = "🔊";
        speaker.onclick = () => playSpeech(div, speaker);
        controlsDiv.appendChild(speaker);

        let translateBtn = document.createElement("div");
        translateBtn.className = "translate-icon";
        let initialLangBtn = isTamilMsg ? "EN" : "TN";
        translateBtn.innerHTML = `<b>${initialLangBtn}</b>`;
        translateBtn.title = "Translate";
        translateBtn.onclick = () => toggleTranslation(div, translateBtn);
        controlsDiv.appendChild(translateBtn);

        div.appendChild(controlsDiv);
    }

    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
    
    // Multiple delayed scrolls to follow the bubble slide-up animation
    setTimeout(() => { chatBox.scrollTop = chatBox.scrollHeight; }, 50);
    setTimeout(() => { chatBox.scrollTop = chatBox.scrollHeight; }, 150);
    setTimeout(() => { chatBox.scrollTop = chatBox.scrollHeight; }, 300);

    const clearChatBtn = document.getElementById("clearChatBtn");
    if (clearChatBtn) clearChatBtn.style.display = "flex";

    if (type === "bot") {
        const lowerText = text.toLowerCase();
        if (lowerText.includes("hi!") || lowerText.includes("hello") || lowerText.includes("welcome") || lowerText.includes("menu")) {
            setTimeout(() => {
                botAvatarAnimator?.triggerWave();
                if (toggleBtn?.classList.contains("animating")) {
                    botToggleAnimator?.triggerWave();
                }
            }, 300);
        }
    }

    return div;
}

async function toggleTranslation(msgDiv, btn) {
    if (!msgDiv.rawText) return;

    let isTamil = /[\u0B80-\u0BFF]/.test(msgDiv.rawText);
    let translateToLabel = isTamil ? "EN" : "TN";
    let translateBackLabel = isTamil ? "TN" : "EN";

    if (msgDiv.translatedText) {
        if (msgDiv.isShowingTranslated) {
            msgDiv.contentSpan.innerHTML = processText(msgDiv.rawText);
            msgDiv.isShowingTranslated = false;
            btn.innerHTML = `<b>${translateToLabel}</b>`;
            btn.style.opacity = "0.6";
        } else {
            msgDiv.contentSpan.innerHTML = processText(msgDiv.translatedText);
            msgDiv.isShowingTranslated = true;
            btn.innerHTML = `<b>${translateBackLabel}</b>`;
            btn.style.opacity = "1";
        }
        return;
    }

    let originalHtml = btn.innerHTML;
    btn.innerHTML = "⏳";
    btn.style.pointerEvents = "none";

    try {
        let targetLang = isTamil ? "english" : "tamil";
        let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
        let response = await fetch(baseUrl + "/api/translate", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Bypass-Tunnel-Reminder": "true"
            },
            body: JSON.stringify({ text: msgDiv.rawText, target_lang: targetLang })
        });

        if (response.ok) {
            let data = await response.json();
            if (data.translation) {
                msgDiv.translatedText = data.translation;
                msgDiv.isShowingTranslated = true;
                msgDiv.contentSpan.innerHTML = processText(data.translation);
                btn.style.opacity = "1";
                btn.innerHTML = `<b>${translateBackLabel}</b>`;
            }
        }
    } catch (e) {
        console.error("Translation error:", e);
    } finally {
        if (!msgDiv.isShowingTranslated) {
            btn.innerHTML = `<b>${translateToLabel}</b>`;
        }
        btn.style.pointerEvents = "auto";
    }
}

let currentSpeechIcon = null;
let speechTimeout = null;
let currentGoogleAudio = null;
let currentAudioPlayer = null;

function executeSpeech(text, iconElement, voices) {
    const isTamil = /[\u0B80-\u0BFF]/.test(text);

    let processedText = text;
    processedText = processedText.replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, " ");
    processedText = processedText.replace(/[*_#`~>|→🟢🔵🚇✨😊🚉💰🗺️🚪🚐🆘📍📞☎️📧🚺🔗🔄⚠️🎟️🕒]/g, " ");

    if (!isTamil) {
        const replacements = [
            { pattern: /\bCMRL\b/gi, replacement: "Chennai Metro Rail" },
            { pattern: /\bMGR\b/gi, replacement: "M G R" },
            { pattern: /\bAG-DMS\b/gi, replacement: "A G D M S" },
            { pattern: /\bCMBT\b/gi, replacement: "C M B T" },
            { pattern: /\bMRTS\b/gi, replacement: "M R T S" },
            { pattern: /St\./gi, replacement: "Saint" },
            { pattern: /\bRs\.?\b/gi, replacement: "Indian Rupees" },
            { pattern: /₹/g, replacement: "Indian Rupees" }
        ];
        replacements.forEach(r => {
            processedText = processedText.replace(r.pattern, r.replacement);
        });
    }

    if (isTamil) {
        processedText = processedText.replace(/அடுத்த நிலையம்/g, "அடுத்த நிலையம்... ");
        processedText = processedText.replace(/\bkm\b/gi, "கிலோமீட்டர்");
        processedText = processedText.replace(/\brs\.?\b/gi, "ரூபாய்");
        processedText = processedText.replace(/₹/g, "ரூபாய் ");
        processedText = processedText.replace(/transfer the line/gi, "வழித்தடத்தை மாற்றவும்");
        processedText = processedText.replace(/interchange/gi, "வழித்தடத்தை மாற்றவும்");
    } else {
        processedText = processedText.replace(/next station/gi, "Next station... ");
        processedText = processedText.replace(/terminating at/gi, "terminating at... ");
        processedText = processedText.replace(/interchange/gi, "interchange... ");
    }

    const paragraphs = processedText.split(/\n+/).filter(p => p.trim().length > 0);
    let currentParaIndex = 0;

    let selectedVoice = null;

    if (isTamil) {
        selectedVoice = voices.find(v => v.lang && v.lang.includes("ta") && (v.name.includes("Google") || v.name.includes("Lekha") || v.name.includes("Pallavi") || v.name.includes("Female")));
        if (!selectedVoice) {
            selectedVoice = voices.find(v => v.lang && v.lang.toLowerCase().includes("ta-in"));
        }
        if (!selectedVoice) {
            selectedVoice = voices.find(v => v.lang && v.lang.toLowerCase().includes("ta"));
        }
        if (!selectedVoice) {
            selectedVoice = voices.find(v => v.name && v.name.toLowerCase().includes("tamil"));
        }
    } else {
        selectedVoice = voices.find(v => v.name.includes("Google US English") || v.name.includes("Microsoft Zira")) || voices.find(v => v.lang && v.lang.startsWith("en")) || voices[0];
    }

    function speakNextParagraph() {
        if (currentParaIndex >= paragraphs.length) {
            iconElement.classList.remove("speaker-playing");
            iconElement.classList.remove("speaker-paused");
            currentSpeechIcon = null;
            return;
        }

        if (isTamil && !selectedVoice) {
            const audioUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(paragraphs[currentParaIndex])}&tl=ta&client=tw-ob`;
            currentGoogleAudio = new Audio(audioUrl);
            currentGoogleAudio.playbackRate = 0.9;

            currentGoogleAudio.onplay = () => {
                iconElement.classList.add("speaker-playing");
                currentSpeechIcon = iconElement;
            };

            currentGoogleAudio.onended = () => {
                currentParaIndex++;
                speechTimeout = setTimeout(speakNextParagraph, 800);
            };

            currentGoogleAudio.onerror = () => {
                console.error("Google TTS Error");
                iconElement.classList.remove("speaker-playing");
                iconElement.classList.remove("speaker-paused");
                currentSpeechIcon = null;
            };

            currentGoogleAudio.play();
            return;
        }

        const utterance = new SpeechSynthesisUtterance(paragraphs[currentParaIndex]);
        utterance.lang = isTamil ? "ta-IN" : "en-IN";
        if (selectedVoice) {
            utterance.voice = selectedVoice;
        }

        utterance.rate = 0.88;
        utterance.pitch = 1.15;
        utterance.volume = 1.0;

        utterance.onstart = () => {
            iconElement.classList.add("speaker-playing");
            currentSpeechIcon = iconElement;
        };

        utterance.onend = () => {
            currentParaIndex++;
            speechTimeout = setTimeout(speakNextParagraph, 800);
        };

        utterance.onerror = (event) => {
            console.error("Speech Error:", event);
            iconElement.classList.remove("speaker-playing");
            iconElement.classList.remove("speaker-paused");
            currentSpeechIcon = null;
        };

        window.speechSynthesis.speak(utterance);
    }

    speakNextParagraph();
}

function getVisibleText(msgDiv) {
    if (msgDiv.isShowingTranslated && msgDiv.translatedText) {
        return msgDiv.translatedText;
    }
    return msgDiv.rawText;
}

function prepareSpeechText(text) {
    if (!text) return "";

    let speechText = text;
    speechText = speechText.replace(/BOOK_NOW_BUTTON:https?:\/\/\S+/gi, " ");
    speechText = speechText.replace(/https?:\/\/\S+/gi, " ");
    speechText = speechText.replace(/\b(?:www\.)?\S+\.(?:com|in|org|net|gov|co)(?:\/\S*)?/gi, " ");
    speechText = speechText.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, " ");
    speechText = speechText.replace(/\bI\s*R\s*C\s*T\s*C\b/gi, " ");
    speechText = speechText.replace(/ஐ\s*ஆர்\s*சி\s*டி\s*சி|ஐஆர்சிடிசி/gi, " ");
    speechText = speechText.replace(/\bbook\s*(?:now|tickets?)\b\s*[:：-]?/gi, " ");
    speechText = speechText.replace(/புத்தகத்தை\s*படிக்க\s*[:：-]?|புக்\s*நவ்\s*[:：-]?|டிக்கெட்\s*முன்பதிவு\s*[:：-]?|இப்போது\s*முன்பதிவு\s*[:：-]?/gi, " ");
    speechText = speechText.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, " ");
    speechText = speechText.replace(/[*_#`~>|[\]{}]/g, " ");
    speechText = speechText.replace(/[•●▪▫◦]/g, ". ");
    speechText = speechText.replace(/\s+(\d+)\.\s+/g, ".\n\n$1. ");
    speechText = speechText.replace(/^\.?\s+/, "");
    speechText = speechText.replace(/\n{3,}/g, "\n\n");
    speechText = speechText.replace(/[ \t]{2,}/g, " ");

    return speechText.trim();
}

function resetSpeechIcon(iconElement) {
    if (!iconElement) return;
    iconElement.innerHTML = "🔊";
    iconElement.classList.remove("speaker-playing");
    iconElement.classList.remove("speaker-paused");
    iconElement.style.opacity = "1";
}

function playSpeech(msgDiv, iconElement) {
    const textToSpeak = prepareSpeechText(getVisibleText(msgDiv));
    if (!textToSpeak || textToSpeak.trim().length === 0) return;

    if (iconElement === currentSpeechIcon && currentAudioPlayer) {
        if (currentAudioPlayer.paused) {
            currentAudioPlayer.play();
            iconElement.classList.add("speaker-playing");
            iconElement.classList.remove("speaker-paused");
            iconElement.style.opacity = "1";
        } else {
            currentAudioPlayer.pause();
            iconElement.classList.remove("speaker-playing");
            iconElement.classList.add("speaker-paused");
            iconElement.style.opacity = "0.6";
        }
        return;
    }

    if (currentAudioPlayer) {
        currentAudioPlayer.pause();
        currentAudioPlayer = null;
    }
    resetSpeechIcon(currentSpeechIcon);

    currentSpeechIcon = iconElement;
    iconElement.innerHTML = "⏳";

    const isTamil = /[\u0B80-\u0BFF]/.test(textToSpeak);
    const langCode = isTamil ? "ta" : "en";
    const baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";

    fetch(baseUrl + "/api/tts", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Bypass-Tunnel-Reminder": "true"
        },
        body: JSON.stringify({ text: textToSpeak, lang: langCode })
    })
        .then(response => response.json())
        .then(data => {
            if (!data.audio_url) {
                console.error("TTS API Error:", data.error);
                resetSpeechIcon(iconElement);
                currentSpeechIcon = null;
                return;
            }

            currentAudioPlayer = new Audio(baseUrl + data.audio_url);

            currentAudioPlayer.onplay = () => {
                iconElement.innerHTML = "🔊";
                iconElement.classList.add("speaker-playing");
                iconElement.classList.remove("speaker-paused");
                iconElement.style.opacity = "1";
            };

            currentAudioPlayer.onended = () => {
                resetSpeechIcon(iconElement);
                currentAudioPlayer = null;
                currentSpeechIcon = null;
            };

            currentAudioPlayer.onerror = () => {
                console.error("Audio playback error");
                resetSpeechIcon(iconElement);
                currentAudioPlayer = null;
                currentSpeechIcon = null;
            };

            currentAudioPlayer.play();
        })
        .catch(err => {
            console.error("TTS Fetch Error:", err);
            resetSpeechIcon(iconElement);
            currentSpeechIcon = null;
        });
}

function addHTMLMessage(html, type) {
    let div = document.createElement("div");
    div.className =
        type === "user"
            ? "user-msg"
            : "bot-msg";
    div.innerHTML = html;
    chatBox.appendChild(div);
    chatBox.scrollTop = chatBox.scrollHeight;
}


window.showHelp = function () {
    let html = `
    <div class="scroll-box">
        <h3 style="margin-bottom: 4px;"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:6px"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3v5z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3v5z"/></svg>Support Center</h3>
        <p class="planner-subtitle" style="margin-bottom: 16px;">Connect with CMRL assistance instantly</p>
        
        <div class="submenu-item-card" onclick="window.showHelplineNumbers()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg></div>
                <div class="submenu-item-title">Helpline Numbers</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>
        
        <div class="submenu-item-card" onclick="window.showStationContact()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><circle cx="12" cy="9" r="2.5"/></svg></div>
                <div class="submenu-item-title">Station Contact</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>
        
        <div class="submenu-item-card" onclick="window.showLostFoundMenu()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></div>
                <div class="submenu-item-title">Lost & Found</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>
        
        <div class="submenu-item-card" onclick="window.showLocation()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></div>
                <div class="submenu-item-title">Metro Locations</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>
    </div>
    `;
    document.getElementById("helpBody").innerHTML = html;
    openScreen("helpScreen");
};

window.showLostFound = function () {
    window.showLostFoundMenu();
};

window.showFeeder = function () {
    let html = `
    <div class="scroll-box">
        <h3 style="margin-bottom: 4px;"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:6px"><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-3.6A2 2 0 0 0 18.5 8H5a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>Feeder Services</h3>
        <p class="planner-subtitle" style="margin-bottom: 16px;">Feeder routes and parking information</p>
        
        <div class="submenu-item-card" onclick="window.showFeederRouteFinder()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M16.2 7.8l-2 6.3-6.4 2.1 2-6.3z"/></svg></div>
                <div class="submenu-item-title">Route Finder</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>
        
        <div class="submenu-item-card" onclick="window.showParkingUI()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 3v18"/></svg></div>
                <div class="submenu-item-title">Parking Information</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>
    </div>
    `;
    document.getElementById("feederServiceBody").innerHTML = html;
    openScreen("feederServiceScreen");
};

window.getUniqueFeederLocations = function () {
    try {
        console.log("[Feeder] Extracting unique locations...");
        if (typeof data === 'undefined' || !Array.isArray(data)) {
            console.warn("[Feeder] Data array is not available");
            return [];
        }

        var locations = [];
        var seen = {};
        for (var i = 0; i < data.length; i++) {
            var d = data[i];
            if (!d) continue;

            var fromClean = String(d.from || "").replace(/ Metro Station| Metro/gi, "").trim();
            var toClean = String(d.to || "").replace(/ Metro Station| Metro/gi, "").trim();

            if (fromClean && !seen[fromClean]) {
                seen[fromClean] = true;
                locations.push(fromClean);
            }
            if (toClean && !seen[toClean]) {
                seen[toClean] = true;
                locations.push(toClean);
            }
        }
        locations.sort(function (a, b) {
            return a.toLowerCase().localeCompare(b.toLowerCase());
        });
        console.log("[Feeder] Successfully loaded " + locations.length + " unique locations");
        return locations;
    } catch (e) {
        console.error("[Feeder] Error getting locations:", e);
        return [];
    }
};

window.swapFeederLocations = function (feederId) {
    try {
        var fromId = feederId ? "from-" + feederId : "feederFromSelect";
        var toId = feederId ? "to-" + feederId : "feederToSelect";
        var fromSelect = document.getElementById(fromId);
        var toSelect = document.getElementById(toId);

        if (fromSelect && toSelect) {
            var temp = fromSelect.value;
            fromSelect.value = toSelect.value;
            toSelect.value = temp;

            try {
                fromSelect.dispatchEvent(new Event('change'));
                toSelect.dispatchEvent(new Event('change'));
            } catch (evErr) {
                console.warn("[Feeder] Dispatch event warning:", evErr);
            }
            console.log("[Feeder] Swapped locations");
        } else {
            console.warn("[Feeder] Swap failed - select elements not found");
        }
    } catch (e) {
        console.error("[Feeder] Swap error:", e);
    }
};

window.handleFeederSearch = function (feederId) {
    try {
        var fromId = (typeof feederId === 'string') ? "from-" + feederId : "feederFromSelect";
        var toId = (typeof feederId === 'string') ? "to-" + feederId : "feederToSelect";
        var resultsId = (typeof feederId === 'string') ? "results-" + feederId : "feederResultsContainer";

        var fromSelect = document.getElementById(fromId);
        var toSelect = document.getElementById(toId);
        var resultsContainer = document.getElementById(resultsId);

        if (!resultsContainer) {
            console.error("[Feeder] Results container not found:", resultsId);
            return;
        }

        var fromVal = (fromSelect && fromSelect.value) ? String(fromSelect.value).trim() : "";
        var toVal = (toSelect && toSelect.value) ? String(toSelect.value).trim() : "";

        console.log("[Feeder] Search: from='" + fromVal + "', to='" + toVal + "'");

        if (!fromVal && !toVal) {
            resultsContainer.innerHTML = '<div class="feeder-empty-state">Please select at least one location to find routes.</div>';
            return;
        }

        if (fromVal && toVal && fromVal.toLowerCase() === toVal.toLowerCase()) {
            resultsContainer.innerHTML = '<div class="feeder-empty-state">Source and destination cannot be the same.</div>';
            return;
        }

        resultsContainer.innerHTML = '<div class="feeder-loader"><div class="spinner"></div><p>Finding routes...</p></div>';

        setTimeout(function () {
            try {
                if (typeof data === 'undefined' || !Array.isArray(data)) {
                    resultsContainer.innerHTML = '<div class="feeder-empty-state">System data unavailable.</div>';
                    return;
                }
                var matchedRoutes = [];
                var searchFrom = fromVal.toLowerCase();
                var searchTo = toVal.toLowerCase();

                for (var i = 0; i < data.length; i++) {
                    var d = data[i];
                    if (!d) continue;
                    var dFrom = String(d.from || "").toLowerCase();
                    var dTo = String(d.to || "").toLowerCase();
                    var dVia = String(d.via || "").toLowerCase();

                    var matchFrom = searchFrom ? (dFrom.indexOf(searchFrom) !== -1 || dVia.indexOf(searchFrom) !== -1) : true;
                    var matchTo = searchTo ? (dTo.indexOf(searchTo) !== -1 || dVia.indexOf(searchTo) !== -1) : true;

                    var reverseMatchFrom = searchFrom ? (dTo.indexOf(searchFrom) !== -1 || dVia.indexOf(searchFrom) !== -1) : true;
                    var reverseMatchTo = searchTo ? (dFrom.indexOf(searchTo) !== -1 || dVia.indexOf(searchTo) !== -1) : true;

                    if ((matchFrom && matchTo) || (reverseMatchFrom && reverseMatchTo)) {
                        matchedRoutes.push(d);
                    }
                }

                console.log("[Feeder] Found " + matchedRoutes.length + " matching routes");
                window.renderFeederResults(matchedRoutes, resultsContainer);
            } catch (e) {
                console.error("[Feeder] Search error:", e);
                resultsContainer.innerHTML = '<div class="feeder-empty-state">An error occurred while searching. Please try again.</div>';
            }
        }, 400);
    } catch (e) {
        console.error("[Feeder] handleFeederSearch error:", e);
    }
};

window.renderFeederResults = function (routes, containerElement) {
    try {
        var container = containerElement || document.getElementById("feederResultsContainer");
        if (!container) {
            console.error("[Feeder] Results container not found for rendering");
            return;
        }

        if (!Array.isArray(routes) || routes.length === 0) {
            container.innerHTML = '<div class="feeder-empty-state">' +
                '<div style="font-size: 30px; margin-bottom: 10px;">🚷</div>' +
                'No feeder services available for this route.' +
                '</div>';
            return;
        }

        var html = "";
        for (var i = 0; i < routes.length; i++) {
            var r = routes[i];
            if (!r) continue;
            var rNo = String(r.routeNo || "N/A");
            var rMb = String(r.minibuses || "0");
            var rFrom = String(r.from || "Unknown");
            var rVia = String(r.via || "Direct");
            var rTo = String(r.to || "Unknown");

            html += '<div class="feeder-result-card">' +
                '<div class="feeder-card-header">' +
                '<span class="feeder-number">🚐 ' + rNo + '</span>' +
                '<span class="feeder-minibuses">' + rMb + ' mini-buses</span>' +
                '</div>' +
                '<div class="feeder-card-route">' +
                '<div class="route-point">' +
                '<span class="dot origin"></span> <b>' + rFrom + '</b>' +
                '</div>' +
                '<div class="route-via">' +
                '<span class="line"></span> <i>Via: ' + rVia + '</i>' +
                '</div>' +
                '<div class="route-point">' +
                '<span class="dot dest"></span> <b>' + rTo + '</b>' +
                '</div>' +
                '</div>' +
                '<div class="feeder-card-footer">' +
                '<span>🕒 Est. 15-20 mins</span>' +
                '<span class="feeder-minibuses" style="background:#d1fae5; color:#065f46; font-size:10px; font-weight:700; padding:2px 6px; box-shadow:none;">🟢 Available</span>' +
                '</div>' +
                '</div>';
        }
        container.innerHTML = html;
        console.log("[Feeder] Rendered " + routes.length + " route cards");
    } catch (e) {
        console.error("[Feeder] renderFeederResults error:", e);
        if (containerElement) containerElement.innerHTML = '<div class="feeder-empty-state">Error rendering results</div>';
    }
};

window.validateLostFoundForm = function () {
    let isValid = true;

    const fields = [
        { id: "lfItemType", errorId: "lfItemTypeError" },
        { id: "lfItemDetails", errorId: "lfItemDetailsError" },
        { id: "lfPlace", errorId: "lfPlaceError" },
        { id: "lfDateTime", errorId: "lfDateTimeError" }
    ];

    fields.forEach(field => {
        const input = document.getElementById(field.id);
        const error = document.getElementById(field.errorId);
        if (input && error) {
            if (!input.value.trim()) {
                input.classList.add("invalid-input");
                error.style.display = "block";
                isValid = false;
            } else {
                input.classList.remove("invalid-input");
                error.style.display = "none";
            }
        }
    });

    return isValid;
};

window.handleLostFoundSubmit = function (event) {
    event.preventDefault();

    if (!window.validateLostFoundForm()) {
        return;
    }

    const submitBtn = document.getElementById("lfSubmitBtn");
    if (!submitBtn) return;

    // Loading state
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner" style="width: 16px; height: 16px; border-width: 2px; display: inline-block; vertical-align: middle; margin-right: 8px;"></span> Submitting Report...`;

    // Simulated API call (1.5 seconds)
    setTimeout(() => {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const dateStr = `${yyyy}${mm}${dd}`;
        const rand = Math.floor(1000 + Math.random() * 9000);
        const refNum = `LF-${dateStr}-${rand}`;

        let html = `
        <div class="scroll-box">
            <div class="trip-planner-container" style="text-align: center; padding: 24px;">
                <div style="font-size: 56px; color: #10b981; margin-bottom: 16px; animation: scaleUp 0.3s ease-out;">✅</div>
                <h3 style="color: #10b981; margin-bottom: 12px; font-family: var(--font-heading);">Report Submitted Successfully</h3>
                
                <div style="background: var(--bg-screen); border: 1px dashed var(--border-color); border-radius: var(--border-radius-md); padding: 14px; margin: 20px 0;">
                    <span style="font-size: 11px; font-weight: 700; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">Reference Number</span>
                    <b style="font-size: 18px; color: var(--brand-primary); font-family: monospace; letter-spacing: 1px;">${refNum}</b>
                </div>
                
                <p style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.6; margin-bottom: 24px;">
                    Our Lost & Found team will contact you if the item is recovered.
                </p>
                
                <button onclick="window.goToHelpScreen()" class="metro-btn" style="width: 100%;">
                    Back to Support Center
                </button>
            </div>
        </div>
        `;
        document.getElementById("reportLostBody").innerHTML = html;
    }, 1500);
};
window.showStation = function () {
};
// Note: showLocation is defined as a combined interactive locator and locations screen in the dedicated section below.
window.showStationCount = function () {
    let total = [...new Set([...blueLine, ...greenLine])].length;
    addMessage(`🚉 Total Metro Stations: ${total}`, "bot");
};

const users = {
    "9843529233": {
        name: "Deepa",
        cardNumber: "NCMC111222333",
        userType: "Normal",
        balance: 180,
        validity: "15-08-2027",
        history: [
            { route: "Central → Airport", fare: 30, date: "28-04-2026" },
            { route: "Egmore → Koyambedu", fare: 20, date: "27-04-2026" }
        ]
    },
    "7401046786": {
        name: "Shereen",
        cardNumber: "NCMC444555666",
        userType: "SV Pass",
        balance: 320,
        validity: "10-12-2027",
        history: [
            { route: "Koyambedu → Airport", fare: 40, date: "28-04-2026" },
            { route: "Alandur → Central", fare: 30, date: "27-04-2026" }
        ]
    }
};

function addOptions() {
    let div = document.createElement("div");
    div.className = "bot-msg";
    div.innerHTML = `
    <div class="menu-card book-ticket-card" onclick="selectOption('ticket')" style="margin-bottom: 10px;">
        <p>Book Your Ticket</p>
        <span class="arrow-icon">›</span>
    </div>
    <div class="menu-grid">
        <div class="menu-card card1" onclick="selectOption('ncmc')">
            <span class="menu-icon"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/><line x1="4" y1="14" x2="8" y2="14"/><path d="M14 13c.6-.6 1-1.2 1-1.2"/><path d="M16 12c.8-.8 1.2-1.6 1.2-1.6"/><path d="M18 11c1-1 1.5-2 1.5-2"/></svg></span>
            <p>NCMC</p>
        </div>
        <div class="menu-card card6" onclick="showTiming()">
            <span class="menu-icon"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="16" rx="2"/><circle cx="9" cy="15" r="1"/><circle cx="15" cy="15" r="1"/><path d="M4 11h16"/><path d="M4 7h16"/><path d="M8 19l-2 3"/><path d="M16 19l2 3"/></svg></span>
            <p>Train Schedule</p>
        </div>
        <div class="menu-card card3" onclick="selectOption('trip')">
            <span class="menu-icon"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/><path d="M12 9V7"/><path d="M12 17v-2"/><path d="M9 12H7"/><path d="M17 12h-2"/></svg></span>
            <p>Trip Planner</p>
        </div>
        <div class="menu-card card4" onclick="showFeeder()">
            <span class="menu-icon"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-3.6A2 2 0 0 0 18.5 8H5a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg></span>
            <p>Feeder Service</p>
        </div>
        <div class="menu-card card5" onclick="selectOption('help')">
            <span class="menu-icon"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3v5z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3v5z"/><circle cx="16" cy="21" r="1"/><path d="M16 21h-4"/></svg></span>
            <p>Help & Helpline</p>
        </div>
        <div class="menu-card card_others" onclick="showOthers()">
            <span class="menu-icon"><svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="currentColor" stroke="none"><circle cx="5" cy="5" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="19" cy="19" r="2"/></svg></span>
            <p>Others</p>
        </div>
    </div>
    `;
    chatBox.appendChild(div);
}

window.selectOption = function (choice) {
    if (choice === "ncmc") {
        window.showNCMCMenu();
    } else if (choice === "ticket") {
        window.open("https://tickets.chennaimetrorail.org/onlineticket", "_blank");
    } else if (choice === "trip") {
        showTripPlannerUI();
    } else if (choice === "help") {
        showHelp();
    } else if (choice === "fare") {
        showFareCalculator();
    }
};

window.showNCMCMenu = function () {
    const body = document.getElementById("ncmcBody");
    if (body) {
        renderNCMCModule(body);
    }
    openScreen("ncmcScreen");
};

window.handleNCMCLogin = function () {
    const input = document.getElementById("ncmcMobileInput");
    if (!input) return;
    const num = input.value.trim();
    if (users[num]) {
        currentUser = num;
        showNCMCMenu();
    } else {
        alert("❌ No user found. Enter a valid registered mobile number.");
    }
};

window.handleNCMCLogout = function () {
    currentUser = null;
    showNCMCMenu();
};

window.selectNCMC = function (type) {
    ncmcStep = type;
    mode = "ncmc";
    if (currentUser) {
        showNCMCResult();
    } else {
        showNCMCMenu();
    }
};

window.showNCMCResult = function () {
    let user = users[currentUser];
    let html = "";
    if (ncmcStep === "details") {
        html = `
        <div class="ncmc-details-card">
            <div class="ncmc-chip">📟</div>
            <div class="ncmc-card-number">${user.cardNumber}</div>
            <div class="ncmc-row">
                <div>
                    <span class="ncmc-label">CARD HOLDER</span>
                    <span class="ncmc-val">${user.name}</span>
                </div>
                <div style="text-align: right;">
                    <span class="ncmc-label">VALIDITY</span>
                    <span class="ncmc-val">${user.validity}</span>
                </div>
            </div>
            <div class="ncmc-balance-row">
                <span class="ncmc-bal-label">CURRENT BALANCE</span>
                <span class="ncmc-bal-val">₹${user.balance}</span>
            </div>
        </div>`;
    } else if (ncmcStep === "history") {
        html = `
        <div class="ncmc-history-container">
            ${user.history.map(h => `
                <div class="ncmc-history-item">
                    <div class="ncmc-history-icon">🕒</div>
                    <div class="ncmc-history-info">
                        <span class="ncmc-history-route">${h.route}</span>
                        <span class="ncmc-history-date">${h.date}</span>
                    </div>
                    <div class="ncmc-history-fare">-₹${h.fare}</div>
                </div>
            `).join("")}
        </div>`;
    }

    html += `
    <button onclick="showNCMCMenu()" class="metro-btn" style="margin-top: 20px; width: 100%;">
        ← Back to NCMC Options
    </button>
    `;
    document.getElementById("ncmcBody").innerHTML = html;

    mode = "";
    ncmcStep = "";
};

function maskCardNumber(cardNumber) {
    if (!cardNumber) return "";
    let clean = cardNumber.toString().trim();
    if (clean.length <= 3) return clean;
    return "xxxxx " + clean.slice(-3);
}

let _modalLastActiveElement = null;
let _modalKeydownHandler = null;

function openModal(type) {
    const overlay = document.getElementById("chatbotModalOverlay");
    const titleText = document.getElementById("modalHeaderText");
    const titleIcon = document.getElementById("modalHeaderIcon");
    const body = document.getElementById("modalBody");
    if (!overlay || !body) return;

    _modalLastActiveElement = document.activeElement;

    if (type === "ncmc") {
        if (titleIcon) titleIcon.textContent = "💳";
        if (titleText) titleText.textContent = "NCMC Card";
        renderNCMCModule(body);
    }

    overlay.style.display = "flex";
    setTimeout(() => {
        overlay.classList.add("show");
        overlay.setAttribute("aria-hidden", "false");
    }, 10);

    _modalKeydownHandler = function (e) {
        if (e.key === "Escape") {
            closeModal();
            return;
        }
        if (e.key === "Tab") {
            const card = document.getElementById("chatbotModalCard");
            if (!card) return;
            const focusable = card.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
            if (focusable.length === 0) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    };
    document.addEventListener("keydown", _modalKeydownHandler);

    setTimeout(() => {
        const closeBtn = document.getElementById("modalCloseBtn");
        if (closeBtn) closeBtn.focus();
    }, 60);
}

function closeModal() {
    const overlay = document.getElementById("chatbotModalOverlay");
    if (!overlay) return;

    overlay.classList.remove("show");
    overlay.setAttribute("aria-hidden", "true");

    if (_modalKeydownHandler) {
        document.removeEventListener("keydown", _modalKeydownHandler);
        _modalKeydownHandler = null;
    }

    setTimeout(() => {
        overlay.style.display = "none";
        const body = document.getElementById("modalBody");
        if (body) body.innerHTML = "";
        if (_modalLastActiveElement) {
            try { _modalLastActiveElement.focus(); } catch (e) { }
            _modalLastActiveElement = null;
        }
    }, 250);
}

function renderNCMCModule(container) {
    let activeTab = "info";

    function render() {
        let tabContent = "";

        if (activeTab === "info") {
            if (currentUser && users[currentUser]) {
                const user = users[currentUser];
                const historyHtml = (user.history || []).map(h => `
                    <div class="history-item">
                        <div class="hist-details">
                            <span class="hist-route">🚇 ${h.route}</span>
                            <span class="hist-date">📅 ${h.date}</span>
                        </div>
                        <span class="hist-fare">-₹${h.fare}</span>
                    </div>
                `).join("");

                tabContent = `
                    <div class="ncmc-card-view">
                        <div class="metro-card-graphics">
                            <div>
                                <div class="card-logo">🚇 CMRL NCMC</div>
                                <div class="card-chip"></div>
                                <div class="card-number">${maskCardNumber(user.cardNumber)}</div>
                            </div>
                            <div class="card-details-row">
                                <div>
                                    <span class="label">CARDHOLDER</span>
                                    <span class="val">${user.name}</span>
                                </div>
                                <div>
                                    <span class="label">VALID TILL</span>
                                    <span class="val">${user.validity}</span>
                                </div>
                                <div>
                                    <span class="label">TYPE</span>
                                    <span class="val">${user.userType}</span>
                                </div>
                            </div>
                            <div class="card-balance-badge">₹${user.balance}</div>
                        </div>
                        <div class="ncmc-history-section">
                            <h4>🕒 Recent Transactions</h4>
                            <div class="history-list">${historyHtml || '<p style="font-size:11px;color:#94a3b8;">No recent history</p>'}</div>
                        </div>
                        <button class="ncmc-logout-btn" id="ncmcLogoutBtn">🔓 Disconnect Account</button>
                    </div>`;
            } else {
                tabContent = `
                    <div class="ncmc-login-form">
                        <p class="ncmc-info-text">Enter your registered mobile number to view your NCMC card details, balance, and recent transaction history.</p>
                        <div class="form-group">
                            <label>📱 Mobile Number</label>
                            <input type="tel" id="ncmcPhoneInput" placeholder="Enter 10-digit mobile number" maxlength="10" pattern="[0-9]*" inputmode="numeric">
                        </div>
                        <p class="ncmc-hint">Demo: 9843529233 or 7401046786</p>
                        <button class="ncmc-submit-btn" id="ncmcVerifyBtn">🔍 Verify & View Card</button>
                        <div id="ncmcLoginError" style="display:none;color:#ef4444;font-size:11px;text-align:center;"></div>
                    </div>`;
            }
        } else if (activeTab === "benefits") {
            tabContent = `
                <div class="ncmc-benefits-list">
                    <div class="benefit-card"><div class="benefit-icon">🔄</div><div><h5>One Card, Multiple Uses</h5><p>Use across metro, buses, and other transport systems supporting NCMC.</p></div></div>
                    <div class="benefit-card"><div class="benefit-icon">💰</div><div><h5>Contactless Payments</h5><p>Tap and go entry at metro gates. No need to buy tokens every time.</p></div></div>
                    <div class="benefit-card"><div class="benefit-icon">🏷️</div><div><h5>Discounted Fares</h5><p>Get up to 10% discount on regular metro fares with NCMC card.</p></div></div>
                    <div class="benefit-card"><div class="benefit-icon">🔒</div><div><h5>Secure & Rechargeable</h5><p>PIN-protected card with easy online and offline recharge options.</p></div></div>
                    <div class="benefit-card"><div class="benefit-icon">♿</div><div><h5>Special Passes</h5><p>Student, senior citizen and differently-abled concession passes available.</p></div></div>
                </div>`;
        } else if (activeTab === "recharge") {
            tabContent = `
                <div class="ncmc-recharge-section">
                    <p style="font-size: 13px; color: var(--text-secondary); margin-bottom: 10px; font-weight: 500; text-align: center;">Select your NCMC Card Issuer:</p>
                    <div style="display: flex; gap: 8px; margin-bottom: 14px;">
                        <button id="ncmcIssuerSbi" class="tab-btn" style="flex: 1; padding: 8px; font-size: 12px; border-radius: 6px; font-weight: 700; border: 1px solid var(--border-color); cursor: pointer; transition: all 0.2s;">SBI Card</button>
                        <button id="ncmcIssuerAirtel" class="tab-btn" style="flex: 1; padding: 8px; font-size: 12px; border-radius: 6px; font-weight: 700; border: 1px solid var(--border-color); cursor: pointer; transition: all 0.2s;">Airtel Card</button>
                    </div>

                    <div id="ncmcRechargeSbi" style="display: none;">
                        <p style="font-size: 11.5px; color: var(--text-muted); margin-bottom: 8px; text-align: center;">Recharge your SBI NCMC card via these official channels:</p>
                        <div class="recharge-grid" style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-bottom: 12px;">
                            <a class="recharge-link-card" href="https://prepaid.sbi.bank.in" target="_blank" style="padding: 10px; display: flex; flex-direction: column; align-items: center; text-decoration: none; color: inherit; background: var(--bg-card); border-radius: 8px; border: 1px solid var(--border-color);"><img src="https://img.icons8.com/color/96/bank.png" alt="SBI Portal" style="width:28px;height:28px;margin-bottom:4px;"><span>SBI Prepaid Portal</span></a>
                            <a class="recharge-link-card" href="https://www.sbi.co.in/web/yono" target="_blank" style="padding: 10px; display: flex; flex-direction: column; align-items: center; text-decoration: none; color: inherit; background: var(--bg-card); border-radius: 8px; border: 1px solid var(--border-color);"><img src="https://img.icons8.com/color/96/google-play.png" alt="SBI YONO" style="width:28px;height:28px;margin-bottom:4px;"><span>SBI YONO / App</span></a>
                        </div>
                    </div>

                    <div id="ncmcRechargeAirtel" style="display: none;">
                        <p style="font-size: 11.5px; color: var(--text-muted); margin-bottom: 8px; text-align: center;">Recharge your Airtel Payments Bank NCMC card:</p>
                        <div class="recharge-grid" style="display: grid; grid-template-columns: 1fr; gap: 8px; margin-bottom: 12px;">
                            <a class="recharge-link-card" href="https://www.airtel.in/thanks-app" target="_blank" style="padding: 10px; display: flex; flex-direction: column; align-items: center; text-decoration: none; color: inherit; background: var(--bg-card); border-radius: 8px; border: 1px solid var(--border-color);"><img src="https://img.icons8.com/color/96/google-play.png" alt="Airtel Thanks" style="width:28px;height:28px;margin-bottom:4px;"><span>Airtel Thanks App</span></a>
                        </div>
                    </div>

                    <div style="border-top: 1px dashed var(--border-color); padding-top: 12px; margin-top: 12px;">
                        <p style="font-size: 12.5px; font-weight: 700; color: var(--brand-primary); margin-bottom: 4px; display: flex; align-items: center; gap: 4px; justify-content: center;">🔄 Universal BBPS / Bharat Connect</p>
                        <p style="font-size: 11px; color: var(--text-secondary); line-height: 1.4; margin: 0 0 10px 0; text-align: center;">Bharat Connect supports recharges for both SBI and Airtel. Open any BBPS app and search <b>"Chennai Metro"</b> in the Metro Recharge section.</p>
                        <div class="recharge-grid" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px;">
                            <a class="recharge-link-card" href="https://pay.google.com/intl/en_in/about/" target="_blank" style="padding: 6px; display: flex; flex-direction: column; align-items: center; text-decoration: none; color: inherit; background: var(--bg-card); border-radius: 8px; border: 1px solid var(--border-color); font-size:11px;"><img src="https://telecomtalk.info/wp-content/uploads/2022/12/gpay-how-to-create-or-find-upi-1200x675.jpg" alt="Google Pay" style="width:20px;height:20px;margin-bottom:4px;border-radius:4px;"><span>GPay</span></a>
                            <a class="recharge-link-card" href="https://paytm.com/metro-card-recharge/chennai-metro" target="_blank" style="padding: 6px; display: flex; flex-direction: column; align-items: center; text-decoration: none; color: inherit; background: var(--bg-card); border-radius: 8px; border: 1px solid var(--border-color); font-size:11px;"><img src="https://img.icons8.com/color/96/paytm.png" alt="Paytm" style="width:20px;height:20px;margin-bottom:4px;"><span>Paytm</span></a>
                            <a class="recharge-link-card" href="https://www.phonepe.com" target="_blank" style="padding: 6px; display: flex; flex-direction: column; align-items: center; text-decoration: none; color: inherit; background: var(--bg-card); border-radius: 8px; border: 1px solid var(--border-color); font-size:11px;"><img src="https://img.icons8.com/color/96/phonepe.png" alt="PhonePe" style="width:20px;height:20px;margin-bottom:4px;"><span>PhonePe</span></a>
                        </div>
                    </div>

                    <div class="recharge-steps" style="margin-top:12px; padding:10px; background: rgba(0,0,0,0.02); border-radius: 8px; border: 1px solid var(--border-color);">
                        <h5 style="margin: 0 0 4px 0; font-size:12px; color: var(--brand-primary);">💡 Activation Step Required</h5>
                        <p style="font-size:11px; margin:0; line-height:1.4; color: var(--text-secondary);">After completing your online top-up, visit any metro station's Ticket Vending Machine (TVM) or Card Reader, insert/tap your card, and select <b>"Web Top-up"</b> to update the balance on the card chip.</p>
                    </div>
                </div>`;
        }

        container.innerHTML = `
            <div class="ncmc-modal-container">
                <div class="tabs-container">
                    <button class="tab-btn ${activeTab === 'info' ? 'active' : ''}" data-ncmc-tab="info">💳 Card Info</button>
                    <button class="tab-btn ${activeTab === 'benefits' ? 'active' : ''}" data-ncmc-tab="benefits">⭐ Benefits</button>
                    <button class="tab-btn ${activeTab === 'recharge' ? 'active' : ''}" data-ncmc-tab="recharge">🔋 Recharge</button>
                </div>
                <div class="tab-content">${tabContent}</div>
            </div>`;

        container.querySelectorAll("[data-ncmc-tab]").forEach(btn => {
            btn.addEventListener("click", function () {
                activeTab = this.getAttribute("data-ncmc-tab");
                render();
            });
        });

        if (activeTab === "recharge") {
            const btnSbi = container.querySelector("#ncmcIssuerSbi");
            const btnAirtel = container.querySelector("#ncmcIssuerAirtel");
            const sbiSec = container.querySelector("#ncmcRechargeSbi");
            const airtelSec = container.querySelector("#ncmcRechargeAirtel");

            function showIssuer(issuer) {
                if (issuer === "sbi") {
                    if (sbiSec) sbiSec.style.display = "block";
                    if (airtelSec) airtelSec.style.display = "none";
                    if (btnSbi) {
                        btnSbi.style.background = "var(--brand-primary)";
                        btnSbi.style.color = "white";
                    }
                    if (btnAirtel) {
                        btnAirtel.style.background = "rgba(0,0,0,0.02)";
                        btnAirtel.style.color = "var(--text-primary)";
                    }
                } else if (issuer === "airtel") {
                    if (sbiSec) sbiSec.style.display = "none";
                    if (airtelSec) airtelSec.style.display = "block";
                    if (btnAirtel) {
                        btnAirtel.style.background = "var(--brand-primary)";
                        btnAirtel.style.color = "white";
                    }
                    if (btnSbi) {
                        btnSbi.style.background = "rgba(0,0,0,0.02)";
                        btnSbi.style.color = "var(--text-primary)";
                    }
                }
            }

            btnSbi?.addEventListener("click", () => showIssuer("sbi"));
            btnAirtel?.addEventListener("click", () => showIssuer("airtel"));

            if (currentUser && users[currentUser]) {
                const card = users[currentUser].cardNumber || "";
                if (card.toLowerCase().includes("airtel") || card.startsWith("9")) {
                    showIssuer("airtel");
                } else {
                    showIssuer("sbi");
                }
            } else {
                showIssuer("sbi");
            }
        }

        const verifyBtn = container.querySelector("#ncmcVerifyBtn");
        if (verifyBtn) {
            verifyBtn.addEventListener("click", function () {
                const phoneInput = container.querySelector("#ncmcPhoneInput");
                const errDiv = container.querySelector("#ncmcLoginError");
                const phone = phoneInput ? phoneInput.value.trim() : "";
                if (!phone || phone.length !== 10) {
                    errDiv.style.display = "block";
                    errDiv.textContent = "Please enter a valid 10-digit mobile number.";
                    return;
                }
                if (users[phone]) {
                    currentUser = phone;
                    mode = "";
                    render();
                } else {
                    errDiv.style.display = "block";
                    errDiv.textContent = "No NCMC card found for this number.";
                }
            });
        }

        const phoneInput = container.querySelector("#ncmcPhoneInput");
        if (phoneInput) {
            phoneInput.addEventListener("keypress", function (e) {
                if (e.key === "Enter") {
                    const btn = container.querySelector("#ncmcVerifyBtn");
                    if (btn) btn.click();
                }
            });
        }

        const logoutBtn = container.querySelector("#ncmcLogoutBtn");
        if (logoutBtn) {
            logoutBtn.addEventListener("click", function () {
                currentUser = null;
                mode = "";
                render();
            });
        }
    }

    render();
}

function handleMessage() {
    let msg = userInput.value.trim();
    if (!msg) return;

    addMessage(msg, "user");
    userInput.value = "";

    if (typeof processBot === "function") {
        processBot(msg);
    }
}
window.showTripPlannerUI = function (fromSt, toSt) {
    let stations = [
        ...new Set([
            ...blueLine,
            ...greenLine
        ])
    ];
    let html = `
    <div class="scroll-box">
        <div class="trip-planner-container">
            <h3>🗺️ Journey Planner</h3>
            <p class="planner-subtitle">Plan your route and estimate fare & timing</p>
            
            <div class="planner-form">
                <div class="input-group">
                    <label>📍 Source Station</label>
                    <select class="fromStation planner-select" id="fromStation">
                        <option value="">Select From Station</option>
                        <optgroup label="🔵 Blue Line">
                            ${blueLine.map(st => `<option value="${st}">${st}</option>`).join("")}
                        </optgroup>
                        <optgroup label="🟢 Green Line">
                            ${greenLine.map(st => `<option value="${st}">${st}</option>`).join("")}
                        </optgroup>
                    </select>
                </div>
                
                <div class="swap-container">
                    <button type="button" class="swap-btn" onclick="window.swapPlannerStations()" title="Swap Stations">⇅</button>
                </div>
                
                <div class="input-group">
                    <label>🏁 Destination Station</label>
                    <select class="toStation planner-select" id="toStation">
                        <option value="">Select To Station</option>
                        <optgroup label="🔵 Blue Line">
                            ${blueLine.map(st => `<option value="${st}">${st}</option>`).join("")}
                        </optgroup>
                        <optgroup label="🟢 Green Line">
                            ${greenLine.map(st => `<option value="${st}">${st}</option>`).join("")}
                        </optgroup>
                    </select>
                </div>
                
                <button onclick="calculateTrip(this)" class="search-route-btn">
                    🔍 Find Route & Fare
                </button>
            </div>
        </div>

        <!-- 🗺️ Embedded Station Locator Map -->
        <div class="map-embed-container" style="margin-top: 20px;">
            <div class="map-header">
                <h4>🗺️ Station Locator & Live Map</h4>
                <span class="map-subtitle">Locate any Chennai Metro station</span>
            </div>
            <div class="locator-controls">
                <select id="locatorStationSelect" class="planner-select" style="padding: 10px; border-radius: 8px; border: 1px solid var(--border-color);">
                    <option value="">Select Station to Locate</option>
                    ${stations.map(st => `<option value="${st}">${st}</option>`).join("")}
                </select>
                <button onclick="window.locateStationOnEmbeddedMap()" class="metro-btn" style="background: var(--brand-primary); color: white; margin: 0; padding: 10px 16px;">
                    📍 Locate
                </button>
                <button onclick="window.showAllStationsOnEmbeddedMap()" class="metro-btn" style="background: #64748b; color: white; margin: 0; padding: 10px 16px;">
                    🌐 Show All
                </button>
            </div>
            <div id="embeddedLocatorMap" style="width: 100%; height: 320px; border-radius: 12px; border: 1px solid var(--border-color); margin-top: 15px; position: relative; z-index: 1;"></div>
        </div>
    </div>
    `;
    document.getElementById("tripPlannerBody").innerHTML = html;

    if (fromSt) {
        const fromSelect = document.getElementById("fromStation");
        if (fromSelect) fromSelect.value = fromSt;
    }
    if (toSt) {
        const toSelect = document.getElementById("toStation");
        if (toSelect) toSelect.value = toSt;
    }

    openScreen("tripPlannerScreen");
    setTimeout(() => {
        window.initEmbeddedLocatorMap();
        if (fromSt && toSt) {
            const searchBtn = document.querySelector("#tripPlannerBody .search-route-btn");
            if (searchBtn) {
                window.calculateTrip(searchBtn);
            }
        }
    }, 100);
};

window.initEmbeddedLocatorMap = function () {
    if (window.locatorMap) {
        window.locatorMap.remove();
        window.locatorMap = null;
    }
    const mapDiv = document.getElementById("embeddedLocatorMap");
    if (!mapDiv) return;

    window.locatorMap = L.map('embeddedLocatorMap', {
        zoomControl: true,
        attributionControl: false
    }).setView([13.0474, 80.2057], 11);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
    }).addTo(window.locatorMap);

    const createPointerIcon = (color) => {
        return L.divIcon({
            className: 'custom-pin-marker',
            html: `<svg width="24" height="34" viewBox="0 0 28 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0px 2px 4px rgba(0,0,0,0.35));">
                <path d="M14 0C6.27 0 0 6.27 0 14C0 24.5 14 40 14 40C14 40 28 24.5 28 14C28 6.27 21.73 0 14 0ZM14 19C11.24 19 9 16.76 9 14C9 11.24 11.24 9 14 9C16.76 9 19 11.24 19 14C19 16.76 16.76 19 14 19Z" fill="${color}"/>
                <circle cx="14" cy="14" r="5" fill="#ffffff"/>
            </svg>`,
            iconSize: [24, 34],
            iconAnchor: [12, 34],
            popupAnchor: [0, -32]
        });
    };

    window.locatorMarkers = {};
    Object.entries(stationCoords).forEach(([stName, coords]) => {
        let isGreen = greenLine.some(g => g.toLowerCase() === stName.toLowerCase() || g.toLowerCase().replace(" metro", "") === stName.toLowerCase());
        let isBlue = blueLine.some(b => b.toLowerCase() === stName.toLowerCase() || b.toLowerCase().replace(" metro", "") === stName.toLowerCase());
        let color = '#2563eb';
        if (isGreen && isBlue) {
            color = '#8b5cf6';
        } else if (isGreen) {
            color = '#16a34a';
        }

        const marker = L.marker(coords, {
            icon: createPointerIcon(color)
        }).addTo(window.locatorMap);

        const popupContent = `
            <div style="font-family: inherit; font-size: 13px; color: #0f172a; padding: 4px;">
                <b style="font-size: 14px;">${stName}</b><br>
                <span style="color: #64748b;">Line: ${isGreen && isBlue ? 'Interchange (Blue/Green)' : (isGreen ? 'Green Line' : 'Blue Line')}</span>
                <div style="margin-top: 8px;">
                    <button onclick="window.viewStationDetailsDirectly('${stName}')" class="metro-btn" style="padding: 4px 8px; font-size: 11px; margin: 0; background: var(--brand-primary); color: white; border-radius: 4px;">
                        ℹ️ View Details
                    </button>
                </div>
            </div>
        `;
        marker.bindPopup(popupContent);
        window.locatorMarkers[stName] = marker;
    });
};

window.locateStationOnEmbeddedMap = function () {
    const select = document.getElementById("locatorStationSelect");
    const station = select ? select.value.trim() : "";
    if (!station) {
        alert("Please select a station to locate!");
        return;
    }
    const marker = window.locatorMarkers[station];
    if (marker && window.locatorMap) {
        window.locatorMap.setView(marker.getLatLng(), 14, { animate: true });
        marker.openPopup();
    }
};

window.showAllStationsOnEmbeddedMap = function () {
    const existing = document.getElementById("fullMapModalPopup");
    if (existing) existing.remove();

    const popup = document.createElement("div");
    popup.id = "fullMapModalPopup";
    popup.style.cssText = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15,23,42,0.7); display:flex; align-items:center; justify-content:center; z-index:12000; animation:fadeIn 0.25s;";
    popup.onclick = function (e) {
        if (e.target === popup) popup.remove();
    };

    popup.innerHTML = `
        <div style="background:white; border-radius:16px; width:92%; max-width:800px; height:85%; max-height:600px; padding:20px; box-shadow:0 25px 50px -12px rgba(0,0,0,0.25); position:relative; display:flex; flex-direction:column; gap:12px; animation:scaleUp 0.2s cubic-bezier(0.16, 1, 0.3, 1); font-family: sans-serif;">
            <div style="display:flex; justify-content:space-between; align-items:center; width:100%;">
                <div>
                    <h3 style="margin: 0; font-size: 18px; color: #0f172a;">🗺️ Chennai Metro System Map</h3>
                    <span style="font-size: 12px; color: #64748b;">Interactive system overview. Click any station pin for detailed info.</span>
                </div>
                <span onclick="document.getElementById('fullMapModalPopup').remove()" style="font-size:26px; font-weight:700; cursor:pointer; color:#94a3b8; user-select:none; line-height:1;">&times;</span>
            </div>
            <div id="modalSystemMap" style="width:100%; flex:1; border:1px solid #e2e8f0; border-radius:12px; min-height: 300px;"></div>
            <div style="display: flex; gap: 16px; font-size: 12px; justify-content: center; padding-top: 4px;">
                <span style="display: flex; align-items: center; gap: 6px;"><span style="width: 12px; height: 12px; border-radius: 50%; background: #2563eb; display: inline-block;"></span> Blue Line</span>
                <span style="display: flex; align-items: center; gap: 6px;"><span style="width: 12px; height: 12px; border-radius: 50%; background: #16a34a; display: inline-block;"></span> Green Line</span>
                <span style="display: flex; align-items: center; gap: 6px;"><span style="width: 12px; height: 12px; border-radius: 50%; background: #8b5cf6; display: inline-block;"></span> Interchange</span>
            </div>
        </div>
    `;

    document.body.appendChild(popup);

    setTimeout(() => {
        const modalMap = L.map('modalSystemMap', {
            zoomControl: true,
            attributionControl: false
        }).setView([13.0474, 80.2057], 11.5);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19
        }).addTo(modalMap);

        // Draw Blue Line Polyline
        let bluePoints = [];
        blueLine.forEach(st => {
            let coords = stationCoords[st];
            if (coords) bluePoints.push(coords);
        });
        L.polyline(bluePoints, {
            color: '#2563eb',
            weight: 5,
            opacity: 0.75
        }).addTo(modalMap);

        // Draw Green Line Polyline
        let greenPoints = [];
        greenLine.forEach(st => {
            let coords = stationCoords[st];
            if (coords) greenPoints.push(coords);
        });
        L.polyline(greenPoints, {
            color: '#16a34a',
            weight: 5,
            opacity: 0.75
        }).addTo(modalMap);

        const createPointerIcon = (color) => {
            return L.divIcon({
                className: 'custom-pin-marker-large',
                html: `<svg width="24" height="34" viewBox="0 0 28 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0px 2px 4px rgba(0,0,0,0.35));">
                    <path d="M14 0C6.27 0 0 6.27 0 14C0 24.5 14 40 14 40C14 40 28 24.5 28 14C28 6.27 21.73 0 14 0ZM14 19C11.24 19 9 16.76 9 14C9 11.24 11.24 9 14 9C16.76 9 19 11.24 19 14C19 16.76 16.76 19 14 19Z" fill="${color}"/>
                    <circle cx="14" cy="14" r="5" fill="#ffffff"/>
                </svg>`,
                iconSize: [24, 34],
                iconAnchor: [12, 34],
                popupAnchor: [0, -32]
            });
        };

        let bounds = [];
        Object.entries(stationCoords).forEach(([stName, coords]) => {
            let isGreen = greenLine.some(g => g.toLowerCase() === stName.toLowerCase() || g.toLowerCase().replace(" metro", "") === stName.toLowerCase());
            let isBlue = blueLine.some(b => b.toLowerCase() === stName.toLowerCase() || b.toLowerCase().replace(" metro", "") === stName.toLowerCase());
            let color = '#2563eb';
            if (isGreen && isBlue) {
                color = '#8b5cf6';
            } else if (isGreen) {
                color = '#16a34a';
            }

            const marker = L.marker(coords, {
                icon: createPointerIcon(color)
            }).addTo(modalMap);
            bounds.push(coords);

            const popupContent = `
                <div style="font-family: inherit; font-size: 13px; color: #0f172a; padding: 4px;">
                    <b style="font-size: 14px;">${stName}</b><br>
                    <span style="color: #64748b;">Line: ${isGreen && isBlue ? 'Interchange' : (isGreen ? 'Green Line' : 'Blue Line')}</span>
                    <div style="margin-top: 8px;">
                        <button onclick="document.getElementById('fullMapModalPopup').remove(); window.viewStationDetailsDirectly('${stName}')" class="metro-btn" style="padding: 4px 8px; font-size: 11px; margin: 0; background: var(--brand-primary); color: white; border-radius: 4px;">
                            ℹ️ View Details
                        </button>
                    </div>
                </div>
            `;
            marker.bindPopup(popupContent);
        });

        if (bounds.length > 0) {
            modalMap.fitBounds(bounds, { padding: [20, 20] });
        }
    }, 150);
};

window.viewStationDetailsDirectly = async function (stationName) {
    try {
        let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
        let response = await fetch(baseUrl + "/api/station/details", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Bypass-Tunnel-Reminder": "true"
            },
            body: JSON.stringify({ station: stationName })
        });
        if (!response.ok) throw new Error("Station details not found");
        let details = await response.json();

        const existing = document.getElementById("stationDetailModalPopup");
        if (existing) existing.remove();

        const popup = document.createElement("div");
        popup.id = "stationDetailModalPopup";
        popup.style.cssText = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15,23,42,0.6); display:flex; align-items:center; justify-content:center; z-index:13000; animation:fadeIn 0.2s;";
        popup.onclick = function (e) {
            if (e.target === popup) popup.remove();
        };

        const colorMap = {
            "Blue": "#2563eb",
            "Green": "#16a34a",
            "Interchange": "#8b5cf6"
        };
        const lineColor = colorMap[details.line_color] || "#2563eb";

        popup.innerHTML = `
            <div style="background:white; border-radius:16px; width:92%; max-width:500px; max-height:80%; overflow-y:auto; padding:24px; box-shadow:0 20px 25px -5px rgba(0,0,0,0.15); position:relative; display:flex; flex-direction:column; gap:16px; animation:scaleUp 0.15s cubic-bezier(0.16, 1, 0.3, 1); font-family: sans-serif; color: #1e293b;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px;">
                    <div>
                        <h3 style="margin: 0; font-size: 18px; color: #0f172a; display: flex; align-items: center; gap: 8px;">
                            🚇 ${details.station_name}
                        </h3>
                        <span style="font-size: 12px; font-weight: 600; color: white; background: ${lineColor}; padding: 2px 8px; border-radius: 12px; margin-top: 4px; display: inline-block;">
                            ${details.line_color} Line (${details.station_type})
                        </span>
                    </div>
                    <span onclick="document.getElementById('stationDetailModalPopup').remove()" style="font-size:24px; font-weight:700; cursor:pointer; color:#94a3b8; user-select:none; line-height:1;">&times;</span>
                </div>
                
                <div style="display:flex; flex-direction:column; gap:12px; font-size: 13.5px;">
                    <div>
                        <strong style="color: #475569;">📍 Address:</strong>
                        <p style="margin: 4px 0 0 0; color: #0f172a; line-height: 1.4;">${details.address || 'N/A'}</p>
                    </div>
                    
                    <div>
                        <strong style="color: #475569;">📞 Contact Helpline:</strong>
                        <p style="margin: 4px 0 0 0; color: #0f172a;">${details.contact || 'N/A'}</p>
                    </div>
                    
                    ${details.platforms.length > 0 ? `
                    <div>
                        <strong style="color: #475569;">🚉 Platforms:</strong>
                        <p style="margin: 4px 0 0 0; color: #0f172a;">${details.platforms.join(', ')}</p>
                    </div>` : ''}

                    ${details.facilities.length > 0 ? `
                    <div>
                        <strong style="color: #475569;">✨ Available Facilities:</strong>
                        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top: 6px;">
                            ${details.facilities.map(f => `<span style="background:#f1f5f9; padding:4px 8px; border-radius:6px; font-size:12px; color:#475569;">✔️ ${f}</span>`).join('')}
                        </div>
                    </div>` : ''}

                    ${details.entrances.length > 0 ? `
                    <div>
                        <strong style="color: #475569;">🚪 Entrances & Exits:</strong>
                        <div style="display:flex; flex-direction:column; gap:8px; margin-top: 6px;">
                            ${details.entrances.map(ent => `
                                <div style="background:#f8fafc; border:1px solid #e2e8f0; padding:10px; border-radius:8px;">
                                    <div style="font-weight:700; color:#0f172a; font-size: 12.5px;">🚪 ${ent.name}</div>
                                    <div style="font-size:12px; color:#64748b; margin-top: 2px;">${ent.desc}</div>
                                    ${ent.accessibilities && ent.accessibilities.length > 0 ? `
                                    <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top: 8px;">
                                        ${ent.accessibilities.map(acc => {
                                            const isYes = acc.toLowerCase().includes('yes');
                                            const rawText = acc.replace(/\s*-\s*(yes|no)/i, '').trim();
                                            const emojiMap = {
                                                'wheel-chair': '♿ Wheelchair',
                                                'wheelchair': '♿ Wheelchair',
                                                'parking': '🅿️ Parking',
                                                'escalator': '🪜 Escalator',
                                                'staircase': '🪜 Staircase',
                                                'lift': '🛗 Lift'
                                            };
                                            const cleanText = emojiMap[rawText.toLowerCase()] || rawText;
                                            if (isYes) {
                                                return `<span style="background:#dcfce7; padding:3px 8px; border-radius:12px; font-size:11px; color:#15803d; font-weight:600; border: 1px solid #bbf7d0; display: inline-flex; align-items: center; gap: 4px;">✅ ${cleanText}</span>`;
                                            } else {
                                                return `<span style="background:#fee2e2; padding:3px 8px; border-radius:12px; font-size:11px; color:#b91c1c; font-weight:600; border: 1px solid #fecaca; display: inline-flex; align-items: center; gap: 4px;">❌ ${cleanText}</span>`;
                                            }
                                        }).join('')}
                                    </div>` : ''}
                                </div>
                            `).join('')}
                        </div>
                    </div>` : ''}
                </div>
            </div>
        `;
        document.body.appendChild(popup);
    } catch (e) {
        alert("Failed to load station details: " + e.message);
    }
};

window.swapPlannerStations = function (fromId = "fromStation", toId = "toStation") {
    const fromSelect = document.getElementById(fromId);
    const toSelect = document.getElementById(toId);
    if (fromSelect && toSelect) {
        const temp = fromSelect.value;
        fromSelect.value = toSelect.value;
        toSelect.value = temp;
    }
};
function findDirectRoute(line, from, to) {
    let start = line.indexOf(from);
    let end = line.indexOf(to);
    if (start === -1 || end === -1) {
        return null;
    }
    if (start < end) {
        return line.slice(start, end + 1);
    }
    return line
        .slice(end, start + 1)
        .reverse();
}
function findShortestRoute(from, to) {
    let bestRoute = null;
    let routeType = "";
    let interchangePoint = "No Interchange";
    let shortest = Infinity;
    // 🔵 BLUE LINE
    let blueRoute =
        findDirectRoute(blueLine, from, to);
    if (blueRoute) {
        bestRoute = blueRoute;
        shortest = blueRoute.length;
        routeType = "🔵 Blue Line";
    }
    // 🟢 GREEN LINE
    let greenRoute =
        findDirectRoute(greenLine, from, to);
    if (
        greenRoute &&
        greenRoute.length < shortest
    ) {
        bestRoute = greenRoute;
        shortest = greenRoute.length;
        routeType = "🟢 Green Line";
    }
    let changes = ["MGR Central", "Arignar Anna Alandur"];
    changes.forEach(change => {
        let part1 =
            findDirectRoute(blueLine, from, change) ||
            findDirectRoute(greenLine, from, change);
        let part2 =
            findDirectRoute(blueLine, change, to) ||
            findDirectRoute(greenLine, change, to);
        if (part1 && part2) {
            let fullRoute = [
                ...part1,
                ...part2.slice(1)
            ];
            if (fullRoute.length < shortest) {
                bestRoute = fullRoute;
                shortest = fullRoute.length;
                routeType = "🔁 Interchange Route";
                interchangePoint =
                    `Change at ${change}`;
            }
        }
    });
    if (!bestRoute) {
        return null;
    }
    return {
        route: bestRoute,
        routeType: routeType,
        interchange: interchangePoint
    };
}
window.calculateTrip = async function (btn) {
    let container = btn ? btn.closest('.scroll-box') : document;
    let fromElement = container.querySelector(".fromStation") || document.getElementById("fromStation");
    let toElement = container.querySelector(".toStation") || document.getElementById("toStation");
    let from = fromElement ? fromElement.value : "";
    let to = toElement ? toElement.value : "";
    if (!from || !to) {
        alert("Select both stations");
        return;
    }
    if (from === to) {
        addMessage("⚠️ Same station selected", "bot");
        return;
    }

    let originalBtnText = "";
    if (btn) {
        originalBtnText = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `<span class="spinner" style="width: 16px; height: 16px; border-width: 2px; display: inline-block; vertical-align: middle; margin-right: 8px;"></span> Calculating...`;
    }

    // Stop any existing GPS watches
    if (window.gpsWatchId) {
        navigator.geolocation.clearWatch(window.gpsWatchId);
        window.gpsWatchId = null;
    }

    try {
        let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
        let response = await fetch(baseUrl + "/api/route", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Bypass-Tunnel-Reminder": "true"
            },
            body: JSON.stringify({ from: from, to: to })
        });

        if (!response.ok) {
            let errorMsg = "Route not found";
            try {
                let errData = await response.json();
                if (errData && errData.error) {
                    errorMsg = errData.error;
                }
            } catch (e) {}
            throw new Error(errorMsg);
        }

        let result = await response.json();

        const interchangeMatch = result.route_text ? result.route_text.match(/Interchange at (.*?) to/) : null;
        const interchangeDisplay = result.type === "direct" ? "No Interchange" : (interchangeMatch ? interchangeMatch[1] : "Alandur / Central");

        let isFareCalc = (screenStack[screenStack.length - 1] === "fareCalculatorScreen" || container.id === "fareCalculatorBody" || container.closest('#fareCalculatorScreen') !== null || container.querySelector("#fareFromStation") !== null);
        let targetBodyId = isFareCalc ? "fareCalculatorBody" : "tripPlannerBody";
        let restartFunction = isFareCalc ? "showFareCalculator()" : "showTripPlannerUI()";
        let restartLabel = isFareCalc ? "🔄 Calculate Another Fare" : "🔄 Plan Another Journey";

        // Calculate rates & stats
        const tokenFare = result.fare || 0;
        const discountedFare = Math.round(tokenFare * 0.8);
        const duration = result.duration || 0;
        const transfersCount = result.type === "direct" ? 0 : 1;

        let actionButtonsHtml = "";
        if (isFareCalc) {
            actionButtonsHtml = `
            <button onclick="${restartFunction}" class="metro-btn" style="flex: 1;">
                ${restartLabel}
            </button>
            `;
        } else {
            actionButtonsHtml = `
            <button onclick="${restartFunction}" class="metro-btn" style="flex: 1;">
                ${restartLabel}
            </button>
            `;
        }

        // Route Instructions Card HTML for Text Tab
        let stepInstructionsHtml = "";
        if (result.detailed_steps && result.detailed_steps.length > 0) {
            result.detailed_steps.forEach((step) => {
                let stationName = step.station;
                let stepText = "";
                let dotColor = "#2563eb"; // Blue line default

                // Determine line color
                let isGreen = greenLine.some(g => g.toLowerCase() === stationName.toLowerCase() || g.toLowerCase().replace(" metro", "") === stationName.toLowerCase());
                if (isGreen) {
                    dotColor = "#16a34a"; // Green
                }

                const stationInteractive = `<strong class="interactive-station" onclick="window.viewStationDetailsDirectly('${stationName.replace(/'/g, "\\\'")}')" ondblclick="window.viewStationDetailsDirectly('${stationName.replace(/'/g, "\\\'")}')" oncontextmenu="event.preventDefault(); window.viewStationDetailsDirectly('${stationName.replace(/'/g, "\\\'")}')" style="cursor: pointer; border-bottom: 1px dashed ${dotColor}; color: inherit;">${stationName}</strong>`;

                if (step.type === "start") {
                    stepText = `<strong style="color: var(--brand-primary); font-size: 14px;">⏰ ${step.time}</strong> - Start at ${stationInteractive} (Board ${isGreen ? 'Green Line' : 'Blue Line'})`;
                } else if (step.type === "end") {
                    stepText = `<strong style="color: #ef4444; font-size: 14px;">🏁 ${step.time}</strong> - Arrive at ${stationInteractive} (Destination)`;
                    dotColor = "#ef4444"; // Red for end
                } else if (step.type === "interchange_arr") {
                    stepText = `<strong style="color: #8b5cf6; font-size: 14px;">🔁 ${step.time}</strong> - Arrive at ${stationInteractive} (Interchange)`;
                    dotColor = "#8b5cf6"; // Purple for interchange
                } else if (step.type === "interchange_dep") {
                    stepText = `<strong style="color: #8b5cf6; font-size: 14px;">🚇 ${step.time}</strong> - Board train at ${stationInteractive} (${isGreen ? 'Green Line' : 'Blue Line'})`;
                    dotColor = "#8b5cf6"; // Purple for interchange
                } else {
                    stepText = `<span style="font-size: 12.5px; opacity: 0.9;">🕒 ${step.time}</span> - Pass ${stationInteractive}`;
                }

                stepInstructionsHtml += `
                <div class="commute-instruction-card" style="display: flex; align-items: center; gap: 12px; margin-bottom: 8px; padding: 10px; border-radius: 8px; background: rgba(255, 255, 255, 0.04); border-left: 4px solid ${dotColor}; text-align: left;">
                    <div class="commute-step-dot" style="width: 10px; height: 10px; border-radius: 50%; background: ${dotColor}; flex-shrink: 0; box-shadow: 0 0 0 3px ${dotColor}22;"></div>
                    <div class="commute-step-text" style="font-size: 13.5px; color: var(--text-primary); margin: 0; line-height: 1.4;">${stepText}</div>
                </div>
                `;
            });
        } else {
            stepInstructionsHtml = `<p>Route details not available.</p>`;
        }

        let html = "";
        if (isFareCalc) {
            html = `
<div class="trip-details fare-results-theme" style="background: #1e293b; color: white; padding: 18px; border-radius: var(--border-radius-lg); font-family: var(--font-body); box-shadow: var(--shadow-md);">
    <div style="margin-bottom: 15px;">
        <span style="font-size: 11px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">FROM</span>
        <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: var(--border-radius-sm); padding: 12px; font-size: 14px; font-weight: 700; display: flex; align-items: center; gap: 8px;">
            🔍 ${from}
        </div>
    </div>
    
    <div style="margin-bottom: 20px;">
        <span style="font-size: 11px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">TO</span>
        <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: var(--border-radius-sm); padding: 12px; font-size: 14px; font-weight: 700; display: flex; align-items: center; gap: 8px;">
            🔍 ${to}
        </div>
    </div>

    <div style="border-top: 1px solid rgba(255,255,255,0.1); padding-top: 15px; display: grid; grid-template-columns: repeat(4, 1fr); text-align: center; gap: 4px;">
        <div>
            <div style="font-size: 10px; font-weight: 800; color: #94a3b8; text-transform: uppercase; margin-bottom: 4px;">TOKEN FARE</div>
            <div style="font-size: 18px; font-weight: 800; color: white;">₹${tokenFare}</div>
        </div>
        <div>
            <div style="font-size: 10px; font-weight: 800; color: #94a3b8; text-transform: uppercase; margin-bottom: 4px;">DISCOUNTED</div>
            <div style="font-size: 18px; font-weight: 800; color: white;">₹${discountedFare}</div>
            <div style="font-size: 8px; color: #94a3b8; margin-top: 2px;">(SVP/SmartCard/QR)</div>
        </div>
        <div>
            <div style="font-size: 10px; font-weight: 800; color: #94a3b8; text-transform: uppercase; margin-bottom: 4px;">DURATION</div>
            <div style="font-size: 18px; font-weight: 800; color: white;">${duration} mins</div>
        </div>
        <div>
            <div style="font-size: 10px; font-weight: 800; color: #94a3b8; text-transform: uppercase; margin-bottom: 4px;">TRANSFERS</div>
            <div style="font-size: 18px; font-weight: 800; color: white;">${transfersCount}</div>
        </div>
    </div>

    <div style="text-align: center; margin-top: 20px;">
        <button onclick="${restartFunction}" class="metro-btn" style="width: 100%; border: 1px solid rgba(255,255,255,0.15); background: rgba(255,255,255,0.05); color: white;">
            ${restartLabel}
        </button>
    </div>
</div>
`;
        } else {
            html = `
<div class="trip-details">
    
    <!-- 🚇 MetroGo Commute Finder stats card -->
    <div class="commute-finder-header">
        <div class="commute-finder-title">🚇 MetroGo Commute Finder</div>
        
        <div class="commute-input-label">FROM</div>
        <div class="commute-input-value" onclick="window.viewStationDetailsDirectly('${from.replace(/'/g, "\\\'")}')" ondblclick="window.viewStationDetailsDirectly('${from.replace(/'/g, "\\\'")}')" oncontextmenu="event.preventDefault(); window.viewStationDetailsDirectly('${from.replace(/'/g, "\\\'")}')" style="cursor: pointer; transition: background 0.2s; border-bottom: 1px dashed rgba(255,255,255,0.25);">🔍 ${from}</div>
        
        <div class="commute-input-label">TO</div>
        <div class="commute-input-value" onclick="window.viewStationDetailsDirectly('${to.replace(/'/g, "\\\'")}')" ondblclick="window.viewStationDetailsDirectly('${to.replace(/'/g, "\\\'")}')" oncontextmenu="event.preventDefault(); window.viewStationDetailsDirectly('${to.replace(/'/g, "\\\'")}')" style="cursor: pointer; transition: background 0.2s; border-bottom: 1px dashed rgba(255,255,255,0.25);">🔍 ${to}</div>
        
        <div class="commute-stats-grid">
            <div class="commute-stat-card">
                <span class="commute-stat-label">TOKEN FARE</span>
                <span class="commute-stat-value">₹${tokenFare}</span>
            </div>
            <div class="commute-stat-card">
                <span class="commute-stat-label">DISCOUNTED</span>
                <span class="commute-stat-value">₹${discountedFare}</span>
                <span class="commute-stat-subtext">(SVP/SmartCard/QR)</span>
            </div>
            <div class="commute-stat-card">
                <span class="commute-stat-label">DURATION</span>
                <span class="commute-stat-value">${duration} mins</span>
            </div>
            <div class="commute-stat-card">
                <span class="commute-stat-label">TRANSFERS</span>
                <span class="commute-stat-value">${transfersCount}</span>
            </div>
        </div>
        
        <div class="commute-book-ticket-container" style="margin-top: 16px; border-top: 1px solid #334155; padding-top: 16px; text-align: center;">
            <button onclick="window.toggleTicketOptions(event)" class="metro-btn" style="width: 100%; background: #16a34a; font-weight: bold; margin: 0; box-shadow: 0 4px 6px -1px rgba(22, 163, 74, 0.2); color: white; border-radius: 8px;">
                🎫 Book Ticket
            </button>
        </div>
    </div>

    <!-- COMMUTE ROUTE NAVIGATION Tabs -->
    <div class="commute-nav-title">COMMUTE ROUTE NAVIGATION</div>
    
    <div class="commute-tabs-container">
        <button class="commute-tab-btn active" id="btnTabText" onclick="window.switchCommuteTab('text')">📝 Text</button>
        <button class="commute-tab-btn" id="btnTabMap" onclick="window.switchCommuteTab('map')">🗺️ Map</button>
    </div>

    <!-- Tab Contents -->
    <div class="commute-tab-content active" id="commuteTabText">
        <div class="commute-instructions-list">
            ${stepInstructionsHtml}
        </div>
    </div>

    <div class="commute-tab-content" id="commuteTabMap">
        <div class="interactive-map-wrapper">
            <!-- Leaflet Interactive Map -->
            <div id="leafletRouteMap" class="leaflet-route-map"></div>
            
            <!-- Floating Widgets -->
            <div class="map-floating-top-card">
                <div class="map-floating-top-info">
                    <span class="map-floating-top-label">Next Station/Place</span>
                    <span class="map-floating-top-value" id="mapNextStationName">Detecting...</span>
                </div>
                <button class="map-floating-top-btn" title="Route Info">➔</button>
            </div>
            
            <div class="map-floating-right-card">
                <span class="map-floating-right-dist" id="mapNextStationDist">-- km</span>
                <span class="map-floating-right-time" id="mapNextStationTime">-- min</span>
            </div>
            
            <button class="map-floating-locate-btn" onclick="window.recenterMapOnUser()" title="Recenter on me">
                🧭
            </button>
        </div>
    </div>

    <!-- Inline Google Map View (Satisfies requirement of having both maps) -->
    <div class="map-embed-container" style="margin-top: 24px; margin-bottom: 15px;">
        <div class="map-header">
            <h4>🗺️ Google Route Transit Map</h4>
            <span class="map-subtitle">${from} → ${to}</span>
        </div>
        <div class="map-iframe-wrapper" style="height: 240px;">
            <iframe class="map-iframe" src="https://www.google.com/maps?saddr=${encodeURIComponent(from + ' Chennai Metro station')}&daddr=${encodeURIComponent(to + ' Chennai Metro station')}&directionsmode=transit&output=embed" allowfullscreen="" loading="lazy"></iframe>
        </div>
    </div>

    <div style="text-align: center; margin-top: 15px; display: flex; gap: 8px;">
        <button onclick="window.viewRouteOnMap('${from}', '${to}')" class="metro-btn" style="flex: 1; background: #0284c7;">
            🗺️ View Route on Map
        </button>
        ${actionButtonsHtml}
    </div>
</div>
`;
        }

        // Switch Tabs Function
        window.switchCommuteTab = function (tabName) {
            document.querySelectorAll(".commute-tab-content").forEach(el => el.classList.remove("active"));
            document.querySelectorAll(".commute-tab-btn").forEach(el => el.classList.remove("active"));

            if (tabName === 'text') {
                document.getElementById("commuteTabText").classList.add("active");
                document.getElementById("btnTabText").classList.add("active");
            } else if (tabName === 'map') {
                document.getElementById("commuteTabMap").classList.add("active");
                document.getElementById("btnTabMap").classList.add("active");
                // Initialize map
                setTimeout(() => {
                    window.initCommuteMap(result.path_stations, interchangeDisplay);
                }, 50);
            }
        };

        // Initialize Leaflet Map
        window.initCommuteMap = function (pathStations, interchangeName) {
            if (!pathStations || pathStations.length === 0) return;

            // Clean up old map instance
            if (window.commuteMap) {
                window.commuteMap.remove();
                window.commuteMap = null;
            }

            const mapDiv = document.getElementById("leafletRouteMap");
            if (!mapDiv) return;

            // Map data
            let points = [];
            let bounds = [];

            pathStations.forEach(st => {
                let stationName = human_readable_map[st] || st;
                // Try direct coordinate matching
                let coords = stationCoords[stationName];
                if (!coords) {
                    // Try case-insensitive matching
                    let matchKey = Object.keys(stationCoords).find(k => k.toLowerCase() === stationName.toLowerCase());
                    if (matchKey) coords = stationCoords[matchKey];
                }
                if (coords) {
                    points.push({ name: stationName, latlng: coords, code: st });
                    bounds.push(coords);
                }
            });

            if (points.length === 0) return;

            // Create map
            window.commuteMap = L.map('leafletRouteMap', {
                zoomControl: false,
                attributionControl: false
            }).setView(points[0].latlng, 13);

            // Add OpenStreetMap tiles
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            }).addTo(window.commuteMap);

            // Fit bounds
            if (bounds.length > 1) {
                window.commuteMap.fitBounds(bounds, { padding: [40, 40] });
            }

            // Draw route polyline
            let routeLatLngs = points.map(p => p.latlng);
            L.polyline(routeLatLngs, {
                color: '#2563eb',
                weight: 5,
                opacity: 0.8,
                dashArray: '2, 6'
            }).addTo(window.commuteMap);

            // Custom pointer icon helper (similar to OpenStreetMap / Leaflet default marker pin)
            const createPointerIcon = (color) => {
                return L.divIcon({
                    className: 'custom-pin-marker',
                    html: `<svg width="28" height="40" viewBox="0 0 28 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0px 3px 5px rgba(0,0,0,0.3));">
                        <path d="M14 0C6.27 0 0 6.27 0 14C0 24.5 14 40 14 40C14 40 28 24.5 28 14C28 6.27 21.73 0 14 0ZM14 19C11.24 19 9 16.76 9 14C9 11.24 11.24 9 14 9C16.76 9 19 11.24 19 14C19 16.76 16.76 19 14 19Z" fill="${color}"/>
                        <circle cx="14" cy="14" r="5" fill="#ffffff"/>
                    </svg>`,
                    iconSize: [28, 40],
                    iconAnchor: [14, 40],
                    popupAnchor: [0, -36]
                });
            };

            // Draw individual marker pins
            points.forEach((p, idx) => {
                let markerColor = '#10b981'; // Green for intermediate

                if (idx === 0) {
                    markerColor = '#2563eb'; // Blue for start
                } else if (idx === points.length - 1) {
                    markerColor = '#ef4444'; // Red for end
                } else if (p.name.toLowerCase() === interchangeName.toLowerCase() || p.code.toLowerCase() === interchangeName.toLowerCase()) {
                    markerColor = '#8b5cf6'; // Purple for interchange
                }

                L.marker(p.latlng, {
                    icon: createPointerIcon(markerColor)
                }).addTo(window.commuteMap).bindPopup(`<b>${p.name}</b>`);
            });

            // Start Geolocation watch
            window.startGPSWatch(points);
        };

        // Watch GPS coordinates
        window.startGPSWatch = function (metroPoints) {
            if (!navigator.geolocation) return;

            if (window.gpsWatchId) {
                navigator.geolocation.clearWatch(window.gpsWatchId);
            }

            const updatePosition = (position) => {
                const uLat = position.coords.latitude;
                const uLng = position.coords.longitude;
                window.userLat = uLat;
                window.userLng = uLng;

                // Update User Marker on Map
                if (window.commuteMap) {
                    if (window.userLocMarker) {
                        window.userLocMarker.setLatLng([uLat, uLng]);
                    } else {
                        window.userLocMarker = L.circleMarker([uLat, uLng], {
                            radius: 8,
                            fillColor: '#0284c7',
                            fillOpacity: 0.9,
                            color: '#ffffff',
                            weight: 2
                        }).addTo(window.commuteMap).bindPopup("<b>You are here</b>");
                    }
                }

                // Find closest station on the route path to the user
                let closestIdx = 0;
                let minDistance = Infinity;

                metroPoints.forEach((pt, idx) => {
                    let dist = window.calculateHaversineDistance(uLat, uLng, pt.latlng[0], pt.latlng[1]);
                    if (dist < minDistance) {
                        minDistance = dist;
                        closestIdx = idx;
                    }
                });

                // Determine Next Station:
                // If we are close (< 0.15km) to the closest station, the next station is the one after it.
                // Otherwise, the next station is the closest station.
                let nextIdx = closestIdx;
                if (minDistance < 0.15 && closestIdx < metroPoints.length - 1) {
                    nextIdx = closestIdx + 1;
                }

                let nextStation = metroPoints[nextIdx];
                let distToNext = window.calculateHaversineDistance(uLat, uLng, nextStation.latlng[0], nextStation.latlng[1]);

                // Estimate walking time at 5 km/h (12 mins per km)
                let timeToNext = Math.round(distToNext * 12);

                // Update floating panels
                const nameEl = document.getElementById("mapNextStationName");
                const distEl = document.getElementById("mapNextStationDist");
                const timeEl = document.getElementById("mapNextStationTime");

                if (nameEl) nameEl.textContent = nextStation.name;
                if (distEl) distEl.textContent = distToNext < 1 ? `${Math.round(distToNext * 1000)} m` : `${distToNext.toFixed(1)} km`;
                if (timeEl) timeEl.textContent = `${timeToNext} min`;
            };

            // Get current location immediately (fast, cached or network based)
            navigator.geolocation.getCurrentPosition(
                updatePosition,
                (err) => {
                    console.warn("Initial quick location failed:", err);
                },
                { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
            );

            // Also watch position with high accuracy
            window.gpsWatchId = navigator.geolocation.watchPosition(
                updatePosition,
                (err) => {
                    console.warn("GPS tracking error: ", err);
                },
                { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
            );
        };

        // Recenter Map on User Location
        window.recenterMapOnUser = function () {
            if (window.commuteMap && window.userLat && window.userLng) {
                window.commuteMap.setView([window.userLat, window.userLng], 15, { animate: true });
            } else {
                alert("Location not locked yet. Please ensure location services are enabled!");
            }
        };

        // Helper Distance Calculation
        window.calculateHaversineDistance = function (lat1, lon1, lat2, lon2) {
            const R = 6371; // Earth radius
            const dLat = (lat2 - lat1) * Math.PI / 180;
            const dLon = (lon2 - lon1) * Math.PI / 180;
            const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLon / 2) * Math.sin(dLon / 2);
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
            return R * c;
        };

        if (isFareCalc) {
            const resultsArea = document.getElementById("fareResultsArea");
            if (resultsArea) {
                document.getElementById("resTokenFare").innerText = "₹" + tokenFare;
                document.getElementById("resDiscounted").innerText = "₹" + discountedFare;
                document.getElementById("resDuration").innerText = duration + " mins";
                document.getElementById("resTransfers").innerText = transfersCount;
                resultsArea.style.display = "block";
            } else {
                document.getElementById(targetBodyId).innerHTML = html;
            }
        } else {
            document.getElementById(targetBodyId).innerHTML = html;
        }
    } catch (e) {
        alert("❌ Route not available: " + e.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalBtnText;
        }
    }
};

window.viewRouteOnMap = function (from, to) {
    const existing = document.getElementById("mapModalPopup");
    if (existing) existing.remove();

    const queryFrom = encodeURIComponent(from + " Chennai Metro station");
    const queryTo = encodeURIComponent(to + " Chennai Metro station");
    const embedUrl = `https://www.google.com/maps?saddr=${queryFrom}&daddr=${queryTo}&directionsmode=transit&output=embed`;

    const popup = document.createElement("div");
    popup.id = "mapModalPopup";
    popup.style.cssText = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15,23,42,0.6); display:flex; align-items:center; justify-content:center; z-index:11000; animation:fadeIn 0.2s;";
    popup.onclick = function (e) {
        if (e.target === popup) popup.remove();
    };

    popup.innerHTML = `<div style="background:white; border-radius:12px; width:92%; max-width:600px; height:80%; max-height:500px; padding:16px; box-shadow:0 20px 25px -5px rgba(0,0,0,0.15); position:relative; display:flex; flex-direction:column; gap:12px; animation:scaleUp 0.15s cubic-bezier(0.16, 1, 0.3, 1);">` +
        `<div style="display:flex; justify-content:space-between; align-items:center; width:100%;">` +
        `<span style="font-size:14px; font-weight:800; color:#0f172a; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">🗺️ Route: ${from} → ${to}</span>` +
        `<span onclick="document.getElementById('mapModalPopup').remove()" style="font-size:22px; font-weight:700; cursor:pointer; color:#94a3b8; user-select:none; margin-left:8px; line-height:1;">&times;</span>` +
        `</div>` +
        `<iframe src="${embedUrl}" style="width:100%; flex:1; border:1px solid #e2e8f0; border-radius:8px;" allowfullscreen="" loading="lazy"></iframe>` +
        `</div>`;

    document.body.appendChild(popup);
};
// Timings are dynamically calculated from GTFS data to ensure 100% accuracy.


// ─── GTFS Schedule Data (Complete CMRL Stations) ────────────────────────────────
const gtfsStopNames = {
    // Blue Line
    "WND": "Wimco Nagar Depot",
    "WN": "Wimco Nagar",
    "WT": "Thiruvottiyur",
    "WTT": "Thiruvottiyur Theradi",
    "KP": "Kaladipet",
    "TG": "Tollgate",
    "NW": "New Washermanpet",
    "TP": "Tondiarpet",
    "STC": "Sir Theagaraya College",
    "WP": "Washermenpet",
    "MN": "Mannadi",
    "HC": "High Court",
    "CC": "MGR Central Metro",
    "GE": "Government Estate",
    "LIC": "LIC",
    "TL": "Thousand Lights",
    "AGDM": "AG-DMS",
    "TN": "Teynampet",
    "ND": "Nandanam",
    "SP": "Saidapet",
    "LM": "Little Mount",
    "GDY": "Guindy",
    "ALN": "Alandur Metro",
    "NR": "Nanganallur Road",
    "MKE": "Meenambakkam",
    "APT": "Chennai Airport",
    // Green Line only
    "EGM": "Egmore",
    "NEL": "Nehru Park",
    "KMC": "Kilpauk Medical College",
    "PAC": "Pachaiyappa's College",
    "SN": "Shenoy Nagar",
    "ANE": "Anna Nagar East",
    "ANT": "Anna Nagar Tower",
    "TM": "Thirumangalam",
    "KB": "Koyambedu",
    "CMBT": "CMBT",
    "AB": "Arumbakkam",
    "VP": "Vadapalani",
    "AN": "Ashok Nagar",
    "EK": "Ekkattuthangal",
    "STM": "St. Thomas Mount"
};

const gtfsPatterns = {
    BLUE_WND_APT: [
        { id: "WND", o: 0 }, { id: "WN", o: 2 }, { id: "WT", o: 4 }, { id: "WTT", o: 6 }, { id: "KP", o: 8 }, { id: "TG", o: 10 }, { id: "NW", o: 12 },
        { id: "TP", o: 14 }, { id: "STC", o: 16 }, { id: "WP", o: 18 }, { id: "MN", o: 20 }, { id: "HC", o: 22 }, { id: "CC", o: 25 }, { id: "GE", o: 27 },
        { id: "LIC", o: 29 }, { id: "TL", o: 31 }, { id: "AGDM", o: 33 }, { id: "TN", o: 35 }, { id: "ND", o: 37 }, { id: "SP", o: 39 }, { id: "LM", o: 41 },
        { id: "GDY", o: 43 }, { id: "ALN", o: 45 }, { id: "NR", o: 47 }, { id: "MKE", o: 49 }, { id: "APT", o: 51 }
    ],
    BLUE_APT_WND: [
        { id: "APT", o: 0 }, { id: "MKE", o: 2 }, { id: "NR", o: 4 }, { id: "ALN", o: 6 }, { id: "GDY", o: 8 }, { id: "LM", o: 10 }, { id: "SP", o: 12 },
        { id: "ND", o: 14 }, { id: "TN", o: 16 }, { id: "AGDM", o: 18 }, { id: "TL", o: 20 }, { id: "LIC", o: 22 }, { id: "GE", o: 24 }, { id: "CC", o: 26 },
        { id: "HC", o: 29 }, { id: "MN", o: 31 }, { id: "WP", o: 33 }, { id: "STC", o: 35 }, { id: "TP", o: 37 }, { id: "NW", o: 39 }, { id: "TG", o: 41 },
        { id: "KP", o: 43 }, { id: "WTT", o: 45 }, { id: "WT", o: 47 }, { id: "WN", o: 49 }, { id: "WND", o: 51 }
    ],
    GREEN_CC_STM: [
        { id: "CC", o: 0 }, { id: "EGM", o: 2 }, { id: "NEL", o: 5 }, { id: "KMC", o: 7 }, { id: "PAC", o: 9 }, { id: "SN", o: 11 }, { id: "ANE", o: 13 },
        { id: "ANT", o: 15 }, { id: "TM", o: 17 }, { id: "KB", o: 20 }, { id: "CMBT", o: 22 }, { id: "AB", o: 24 }, { id: "VP", o: 26 }, { id: "AN", o: 28 },
        { id: "EK", o: 30 }, { id: "ALN", o: 33 }, { id: "STM", o: 36 }
    ],
    GREEN_STM_CC: [
        { id: "STM", o: 0 }, { id: "ALN", o: 3 }, { id: "EK", o: 6 }, { id: "AN", o: 8 }, { id: "VP", o: 10 }, { id: "AB", o: 12 }, { id: "CMBT", o: 14 },
        { id: "KB", o: 16 }, { id: "TM", o: 19 }, { id: "ANT", o: 21 }, { id: "ANE", o: 23 }, { id: "SN", o: 25 }, { id: "PAC", o: 27 }, { id: "KMC", o: 29 },
        { id: "NEL", o: 31 }, { id: "EGM", o: 34 }, { id: "CC", o: 36 }
    ],
    IC_CC_APT: [
        { id: "CC", o: 0 }, { id: "EGM", o: 2 }, { id: "NEL", o: 5 }, { id: "KMC", o: 7 }, { id: "PAC", o: 9 }, { id: "SN", o: 11 }, { id: "ANE", o: 13 },
        { id: "ANT", o: 15 }, { id: "TM", o: 17 }, { id: "KB", o: 20 }, { id: "CMBT", o: 22 }, { id: "AB", o: 24 }, { id: "VP", o: 26 }, { id: "AN", o: 28 },
        { id: "EK", o: 30 }, { id: "ALN", o: 33 }, { id: "NR", o: 35 }, { id: "MKE", o: 37 }, { id: "APT", o: 39 }
    ],
    IC_APT_CC: [
        { id: "APT", o: 0 }, { id: "MKE", o: 2 }, { id: "NR", o: 4 }, { id: "ALN", o: 6 }, { id: "EK", o: 9 }, { id: "AN", o: 11 }, { id: "VP", o: 13 },
        { id: "AB", o: 15 }, { id: "CMBT", o: 17 }, { id: "KB", o: 19 }, { id: "TM", o: 22 }, { id: "ANT", o: 24 }, { id: "ANE", o: 26 }, { id: "SN", o: 28 },
        { id: "PAC", o: 30 }, { id: "KMC", o: 32 }, { id: "NEL", o: 34 }, { id: "EGM", o: 37 }, { id: "CC", o: 39 }
    ]
};

// Trips: p=pattern, r=route, c=color, h=headsign, s=service days (0=Sun..6=Sat), fd=first departure (min from midnight), f=frequencies [start,end,headway] in min
const gtfsTrips = [
    { p: "BLUE_APT_WND", r: "Blue Line", c: "#2563eb", h: "Wimco Nagar Depot", s: [1, 2, 3, 4, 5, 6], fd: 291, f: [[300, 480, 7], [480, 660, 6], [660, 1020, 7], [1020, 1200, 6], [1200, 1320, 7], [1320, 1380, 15]] },
    { p: "BLUE_WND_APT", r: "Blue Line", c: "#2563eb", h: "Airport", s: [1, 2, 3, 4, 5, 6], fd: 296, f: [[300, 480, 7], [480, 660, 6], [660, 1020, 7], [1020, 1200, 6], [1200, 1320, 7], [1320, 1380, 15]] },
    { p: "GREEN_CC_STM", r: "Green Line", c: "#16a34a", h: "St. Thomas Mount", s: [1, 2, 3, 4, 5, 6], fd: 302, f: [[300, 480, 14], [480, 660, 12], [660, 1020, 14], [1020, 1200, 12], [1200, 1320, 14], [1320, 1380, 30]] },
    { p: "GREEN_STM_CC", r: "Green Line", c: "#16a34a", h: "Chennai Central", s: [1, 2, 3, 4, 5, 6], fd: 301, f: [[300, 480, 14], [480, 660, 12], [660, 1020, 14], [1020, 1200, 12], [1200, 1320, 14], [1320, 1380, 30]] },
    { p: "IC_CC_APT", r: "Inter-Corridor", c: "#f59e0b", h: "Airport", s: [1, 2, 3, 4, 5, 6], fd: 295, f: [[300, 480, 14], [480, 660, 12], [660, 1020, 14], [1020, 1200, 12], [1200, 1320, 14], [1320, 1380, 30]] },
    { p: "IC_APT_CC", r: "Inter-Corridor", c: "#f59e0b", h: "Chennai Central", s: [1, 2, 3, 4, 5, 6], fd: 302, f: [[300, 480, 14], [480, 660, 12], [660, 1020, 14], [1020, 1200, 12], [1200, 1320, 14], [1320, 1380, 30]] },
    { p: "BLUE_APT_WND", r: "Blue Line", c: "#2563eb", h: "Wimco Nagar Depot", s: [0], fd: 302, f: [[300, 720, 10], [720, 1200, 7], [1200, 1320, 10], [1320, 1380, 15]] },
    { p: "BLUE_WND_APT", r: "Blue Line", c: "#2563eb", h: "Airport", s: [0], fd: 303, f: [[300, 720, 10], [720, 1200, 7], [1200, 1320, 10], [1320, 1380, 15]] },
    { p: "GREEN_CC_STM", r: "Green Line", c: "#16a34a", h: "St. Thomas Mount", s: [0], fd: 291, f: [[300, 720, 20], [720, 1200, 14], [1200, 1320, 20], [1320, 1380, 30]] },
    { p: "GREEN_STM_CC", r: "Green Line", c: "#16a34a", h: "Chennai Central", s: [0], fd: 291, f: [[300, 720, 20], [720, 1200, 14], [1200, 1320, 20], [1320, 1380, 30]] },
    { p: "IC_CC_APT", r: "Inter-Corridor", c: "#f59e0b", h: "Airport", s: [0], fd: 301, f: [[300, 720, 20], [720, 1200, 14], [1200, 1320, 20], [1320, 1380, 30]] },
    { p: "IC_APT_CC", r: "Inter-Corridor", c: "#f59e0b", h: "Chennai Central", s: [0], fd: 295, f: [[300, 720, 20], [720, 1200, 14], [1200, 1320, 20], [1320, 1380, 30]] }
];

function formatScheduleTime(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const h12 = h % 12 || 12;
    const ampm = h < 12 ? "AM" : "PM";
    return h12 + ":" + String(m).padStart(2, "0") + " " + ampm;
}

function getGTFSStopId(stationName) {
    if (!stationName) return null;
    const norm = normalizeStation(stationName);
    for (const [id, val] of Object.entries(gtfsStopNames)) {
        if (normalizeStation(val) === norm) {
            return id;
        }
    }
    // Direct matches for naming overrides
    if (norm === "MGRCENTRAL" || norm === "CENTRAL") return "CC";
    if (norm === "AGDMS" || norm === "AGDMSMETRO") return "AGDM";
    if (norm === "ALANDUR" || norm === "ARIGNARANNAALANDUR") return "ALN";
    if (norm === "CHENNAIINTERNATIONALAIRPORT" || norm === "AIRPORT") return "APT";
    if (norm === "KILPAUKMEDICALCOLLEGE" || norm === "KILPAUK") return "KMC";
    if (norm === "PACHAIYAPPASCOLLEGE") return "PAC";
    return null;
}

function getDynamicStationTimings(stationName, dayOfWeek) {
    const sId = getGTFSStopId(stationName);
    if (!sId) return null;

    if (dayOfWeek === undefined) {
        dayOfWeek = new Date().getDay(); // 0 = Sunday, 1 = Monday, etc.
    }

    const departures = [];
    for (const trip of gtfsTrips) {
        if (!trip.s.includes(dayOfWeek)) continue;
        const pattern = gtfsPatterns[trip.p];
        const idx = pattern.findIndex(x => x.id === sId);
        if (idx === -1) continue;

        const offset = pattern[idx].o;
        const firstFreqStart = trip.f.length > 0 ? trip.f[0][0] : Infinity;
        if (trip.fd < firstFreqStart) {
            departures.push(trip.fd + offset);
        }
        for (const [start, end, headway] of trip.f) {
            let t = start;
            while (t <= end) {
                departures.push(t + offset);
                t += headway;
            }
        }
    }

    if (departures.length === 0) return null;

    departures.sort((a, b) => a - b);
    return {
        firstTrain: formatScheduleTime(departures[0]),
        lastTrain: formatScheduleTime(departures[departures.length - 1]),
        firstTrainMins: departures[0],
        lastTrainMins: departures[departures.length - 1]
    };
}


function generateGTFSSchedule(fromId, toId, dayOfWeek) {
    const departures = [];
    for (const trip of gtfsTrips) {
        if (!trip.s.includes(dayOfWeek)) continue;
        const pattern = gtfsPatterns[trip.p];
        const fromIdx = pattern.findIndex(s => s.id === fromId);
        const toIdx = pattern.findIndex(s => s.id === toId);
        if (fromIdx === -1 || toIdx === -1 || fromIdx >= toIdx) continue;
        const fromOff = pattern[fromIdx].o;
        const travelTime = pattern[toIdx].o - fromOff;
        const templateDep = trip.fd + fromOff;
        const firstFreqStart = trip.f.length > 0 ? trip.f[0][0] : Infinity;
        if (trip.fd < firstFreqStart) {
            departures.push({ dep: templateDep, arr: templateDep + travelTime, route: trip.r, color: trip.c, headsign: trip.h });
        }
        for (const [start, end, headway] of trip.f) {
            let t = start;
            while (t <= end) {
                departures.push({ dep: t + fromOff, arr: t + fromOff + travelTime, route: trip.r, color: trip.c, headsign: trip.h });
                t += headway;
            }
        }
    }
    departures.sort((a, b) => a.dep - b.dep);
    const unique = [];
    for (const d of departures) {
        if (unique.length === 0 || d.dep !== unique[unique.length - 1].dep || d.route !== unique[unique.length - 1].route) {
            unique.push(d);
        }
    }
    return unique;
}

function buildGTFSStationOptions() {
    const blueOrder = ["WND", "WN", "WT", "WTT", "KP", "TG", "NW", "TP", "STC", "WP", "MN", "HC", "CC", "GE", "LIC", "TL", "AGDM", "TN", "ND", "SP", "LM", "GDY", "ALN", "NR", "MKE", "APT"];
    const greenOnly = ["EGM", "NEL", "KMC", "PAC", "SN", "ANE", "ANT", "TM", "KB", "CMBT", "AB", "VP", "AN", "EK", "STM"];
    let html = '<optgroup label="🔵 Blue Line">';
    for (const id of blueOrder) html += '<option value="' + id + '">' + gtfsStopNames[id] + '</option>';
    html += '</optgroup><optgroup label="🟢 Green Line">';
    for (const id of greenOnly) html += '<option value="' + id + '">' + gtfsStopNames[id] + '</option>';
    html += '</optgroup>';
    return html;
}

window.showTiming = function () {
    const opts = buildGTFSStationOptions();
    const today = new Date().getDay();
    const wdA = (today >= 1 && today <= 5) ? 'active' : '';
    const satA = (today === 6) ? 'active' : '';
    const sunA = (today === 0) ? 'active' : '';
    let html = '<div class="scroll-box" style="gap:10px;">' +
        '<div class="schedule-form-card">' +
        '<div class="input-group"><label>📍 From Station</label>' +
        '<select id="scheduleFromStation" class="planner-select" style="width:100%;"><option value="">Select Departure Station</option>' + opts + '</select></div>' +
        '<div class="swap-container"><button type="button" class="swap-btn" onclick="window.swapScheduleStations()" title="Swap Stations">⇅</button></div>' +
        '<div class="input-group"><label>🏁 To Station</label>' +
        '<select id="scheduleToStation" class="planner-select" style="width:100%;"><option value="">Select Arrival Station</option>' + opts + '</select></div>' +
        '<div class="schedule-day-selector"><span class="schedule-day-label">📅 Schedule for:</span>' +
        '<div class="day-toggle-group">' +
        '<button class="day-toggle-btn ' + wdA + '" data-day="WD" onclick="window.selectScheduleDay(this)">Weekday</button>' +
        '<button class="day-toggle-btn ' + satA + '" data-day="SAT" onclick="window.selectScheduleDay(this)">Saturday</button>' +
        '<button class="day-toggle-btn ' + sunA + '" data-day="SUN" onclick="window.selectScheduleDay(this)">Sunday</button>' +
        '</div></div></div>' +
        '<button onclick="window.showScheduleResults()" class="metro-btn" style="width:100%;margin-top:10px;">🔍 Show Train Schedule</button>' +
        '<div id="scheduleResultsContainer" style="margin-top:4px;"></div></div>';
    document.getElementById("timingBody").innerHTML = html;
    openScreen("timingScreen");
};

window.swapScheduleStations = function () {
    const f = document.getElementById("scheduleFromStation");
    const t = document.getElementById("scheduleToStation");
    if (f && t) { const v = f.value; f.value = t.value; t.value = v; }
};

window.selectScheduleDay = function (btn) {
    document.querySelectorAll(".day-toggle-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
};

// Store current schedule globally so chips can reference it
let currentActiveSchedule = [];
let currentActiveInterchange = false;
let currentActiveInterchangeName = "";

window.showScheduleResults = async function () {
    const fromId = document.getElementById("scheduleFromStation").value;
    const toId = document.getElementById("scheduleToStation").value;
    if (!fromId || !toId) { alert("❌ Please select both stations"); return; }
    if (fromId === toId) { alert("❌ From and To cannot be the same"); return; }
    const activeBtn = document.querySelector(".day-toggle-btn.active");
    const dayType = activeBtn ? activeBtn.getAttribute("data-day") : "WD";

    const container = document.getElementById("scheduleResultsContainer");
    container.innerHTML = '<div style="display:flex; justify-content:center; align-items:center; height:120px;"><div class="loading-spinner"></div></div>';

    try {
        const response = await fetch('/api/schedule', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ from: fromId, to: toId, day: dayType })
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || "Failed to load schedule");
        }

        const data = await response.json();
        let schedule = data.schedule;
        const isInterchange = data.is_interchange;
        const interchangeStationName = data.interchange_station_name;

        // Map indices to each trip in schedule
        schedule = schedule.map((trip, idx) => Object.assign({}, trip, { idx: idx }));
        currentActiveSchedule = schedule;
        currentActiveInterchange = isInterchange;
        currentActiveInterchangeName = interchangeStationName;

        if (schedule.length === 0) {
            container.innerHTML = '<div class="schedule-no-results"><div style="font-size:40px;margin-bottom:12px;">🚫</div><h4>No Route Found</h4><p>No connections available between these stations.</p></div>';
            return;
        }

        const fromName = gtfsStopNames[fromId];
        const toName = gtfsStopNames[toId];
        const firstTrain = schedule[0];
        const lastTrain = schedule[schedule.length - 1];
        const travelTime = firstTrain.arr - firstTrain.dep;
        const now = new Date();
        const currentMin = now.getHours() * 60 + now.getMinutes();
        const todayDow = now.getDay();
        const isToday = (dayType === "SUN" && todayDow === 0) || (dayType === "SAT" && todayDow === 6) || (dayType === "WD" && todayDow >= 1 && todayDow <= 5);

        let nextIdx = -1;
        if (isToday) {
            for (let i = 0; i < schedule.length; i++) {
                if (schedule[i].dep >= currentMin) {
                    nextIdx = i;
                    break;
                }
            }
        }

        const periods = [
            { name: "Early Morning", emoji: "🌅", start: 240, end: 480, trains: [] },
            { name: "Morning Peak", emoji: "☀️", start: 480, end: 660, trains: [] },
            { name: "Midday", emoji: "🌤️", start: 660, end: 1020, trains: [] },
            { name: "Evening Peak", emoji: "🌆", start: 1020, end: 1200, trains: [] },
            { name: "Late Evening", emoji: "🌙", start: 1200, end: 1440, trains: [] }
        ];
        schedule.forEach(function (d) {
            for (const p of periods) {
                if (d.dep >= p.start && d.dep < p.end) {
                    p.trains.push(d);
                    break;
                }
            }
        });

        let html = '<div class="schedule-summary">' +
            '<div class="schedule-summary-card first-train-card"><span class="schedule-card-label">First Train</span><b class="schedule-card-time">🌅 ' + formatScheduleTime(firstTrain.dep) + '</b><span class="route-badge" style="background:' + firstTrain.color + '18;color:' + firstTrain.color + ';border:1px solid ' + firstTrain.color + '40;">' + (isInterchange ? 'Interchange' : firstTrain.route) + '</span></div>' +
            '<div class="schedule-summary-card last-train-card"><span class="schedule-card-label">Last Train</span><b class="schedule-card-time">🌙 ' + formatScheduleTime(lastTrain.dep) + '</b><span class="route-badge" style="background:' + lastTrain.color + '18;color:' + lastTrain.color + ';border:1px solid ' + lastTrain.color + '40;">' + (isInterchange ? 'Interchange' : lastTrain.route) + '</span></div></div>';

        html += '<div class="schedule-direction-info"><div class="schedule-dir-row"><span>📍 ' + fromName + '</span><span class="schedule-dir-arrow">→</span><span>🏁 ' + toName + '</span></div>' +
            '<div class="schedule-meta-row"><span class="schedule-meta-badge">⏱️ ~' + travelTime + ' min journey</span><span class="schedule-meta-badge">🚇 ' + schedule.length + ' options</span>' +
            (isInterchange ? '<span class="schedule-meta-badge" style="background:#fef08a;color:#854d0e;">🔄 Transfer at ' + interchangeStationName + '</span>' : '') +
            '</div></div>';

        if (isToday) {
            if (nextIdx >= 0) {
                const nextTrain = schedule[nextIdx];
                const minsAway = nextTrain.dep - currentMin;
                html += `<div class="schedule-next-train" onclick="window.openSchedulePopup(${nextIdx})" style="cursor:pointer;" title="Click to view connection details">` +
                    `<div class="next-train-pulse"></div>` +
                    `<div class="next-train-info">` +
                    `<span class="next-train-label">Next Train</span>` +
                    `<b class="next-train-time">${formatScheduleTime(nextTrain.dep)}</b>` +
                    `<span class="next-train-route" style="color:${nextTrain.color}">${isInterchange ? 'Via ' + interchangeStationName : nextTrain.route}</span>` +
                    `</div>` +
                    `<div class="next-train-countdown">${minsAway} min</div>` +
                    `</div>`;
            } else {
                html += '<div class="schedule-next-train ended"><span>🚫 Service ended for today</span></div>';
            }
        }

        html += '<button onclick="window.toggleFullSchedule()" class="metro-btn" style="width:100%; margin-top:10px; background:#f1f5f9; color:var(--text-primary); border:1px solid var(--border-color); box-shadow:none;">📅 View Full Day Schedule</button>' +
            '<div id="fullScheduleContainer" style="display:none; margin-top:10px;">' +
            '<div class="schedule-periods">';

        for (const period of periods) {
            if (period.trains.length === 0) continue;
            var gaps = [];
            for (var i = 1; i < period.trains.length; i++) gaps.push(period.trains[i].dep - period.trains[i - 1].dep);
            var avgFreq = gaps.length > 0 ? Math.round(gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length) : 0;
            html += '<div class="schedule-period-group"><div class="schedule-period-header"><span class="period-name">' + period.emoji + ' ' + period.name + '</span>' + (avgFreq > 0 ? '<span class="period-freq">Every ~' + avgFreq + ' min</span>' : '') + '</div><div class="schedule-time-chips">';
            for (const t of period.trains) {
                var cls = "time-chip";
                if (t.idx === nextIdx) cls += " next-train";
                else if (isToday && t.dep < currentMin) cls += " past";

                let extraBadge = "";
                if (t.crowdsourced_delay) {
                    cls += " crowdsourced-delay-chip";
                    extraBadge = ' <span style="font-size:9px; vertical-align:middle;" title="Adjusted by user reports">⏱️</span>';
                } else if (t.crowdsourced_new) {
                    cls += " crowdsourced-new-chip";
                    extraBadge = ' <span style="font-size:9px; vertical-align:middle;" title="Reported by users">✨</span>';
                }

                html += '<span class="' + cls + '" id="time-chip-' + t.idx + '" onclick="window.openSchedulePopup(' + t.idx + ')" style="cursor:pointer;" title="Click to view connection details"><span class="chip-route-dot" style="background:' + t.color + '"></span>' + formatScheduleTime(t.dep) + extraBadge + '</span>';
            }
            html += '</div></div>';
        }
        html += '</div></div>';

        // Add Feedback Section
        html += '<div class="schedule-feedback-section">' +
            '<div class="feedback-section-title">📝 Report Timetable Feedback</div>' +
            '<div class="feedback-section-desc">Help us keep the metro timings 100% accurate. If you notice any mismatch in train times or frequencies, please let us know:</div>' +
            '<div class="feedback-row">' +
            '<div class="feedback-input-half">' +
            '<label style="font-size:10px; font-weight:700; color:var(--text-secondary);">Issue Type</label>' +
            '<select id="fbIssueType" class="planner-select" style="width:100%; font-size:11px; padding:4px; height:28px;"><option value="incorrect_time">Incorrect Train Time</option><option value="incorrect_freq">Incorrect Frequency</option><option value="delay">Unscheduled Delay/Cancellation</option><option value="other">Other Timing Issue</option></select>' +
            '</div>' +
            '<div class="feedback-input-half">' +
            '<label style="font-size:10px; font-weight:700; color:var(--text-secondary);">Actual Time Observed</label>' +
            '<input type="time" id="fbTimeObserved" class="planner-select" style="width:100%; font-size:11px; padding:4px; height:28px; box-sizing:border-box;">' +
            '</div>' +
            '</div>' +
            '<textarea id="fbDetails" class="feedback-textarea" placeholder="Describe the timing issue (e.g., The 8:15 AM train from Guindy was delayed by 5 mins, or the last train departed at 11:15 PM instead of 11:21 PM)..."></textarea>' +
            '<button onclick="window.submitScheduleFeedback()" class="feedback-btn">Submit Feedback</button>' +
            '</div>';

        container.innerHTML = html;
    } catch (err) {
        container.innerHTML = '<div class="schedule-no-results"><div style="font-size:40px;margin-bottom:12px;">❌</div><h4>Error</h4><p>' + err.message + '</p></div>';
    }
};

window.submitScheduleFeedback = async function () {
    const fromId = document.getElementById("scheduleFromStation").value;
    const toId = document.getElementById("scheduleToStation").value;
    const activeBtn = document.querySelector(".day-toggle-btn.active");
    const dayType = activeBtn ? activeBtn.getAttribute("data-day") : "WD";

    const issueType = document.getElementById("fbIssueType").value;
    const timeObserved = document.getElementById("fbTimeObserved").value;
    const details = document.getElementById("fbDetails").value.trim();

    if (!details) {
        alert("⚠️ Please enter additional details describing the issue.");
        return;
    }

    try {
        const response = await fetch('/api/schedule/feedback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                from_station: gtfsStopNames[fromId] || fromId,
                to_station: gtfsStopNames[toId] || toId,
                day_type: dayType,
                issue_type: issueType,
                time_observed: timeObserved,
                details: details
            })
        });

        if (response.ok) {
            alert("✅ Thank you for your feedback! It has been submitted successfully to help us improve the timetable accuracy.");
            document.getElementById("fbDetails").value = "";
            document.getElementById("fbTimeObserved").value = "";
        } else {
            alert("❌ Failed to submit feedback. Please try again later.");
        }
    } catch (err) {
        alert("❌ Error: " + err.message);
    }
};

window.openSchedulePopup = function (idx) {
    const schedule = currentActiveSchedule;
    if (!schedule || idx < 0 || idx >= schedule.length) return;
    const t = schedule[idx];

    // Remove existing popup if any
    window.closeSchedulePopup();

    const now = new Date();
    const currentMin = now.getHours() * 60 + now.getMinutes();
    const minsAway = t.dep - currentMin;

    let countdownHTML = "";
    if (minsAway >= 0) {
        countdownHTML = `<span style="background:${t.color}; color:white; font-size:10px; font-weight:800; padding:2px 8px; border-radius:10px;">${minsAway} min away</span>`;
    } else {
        countdownHTML = `<span style="background:#94a3b8; color:white; font-size:10px; font-weight:800; padding:2px 8px; border-radius:10px;">Departed</span>`;
    }

    let routeDetailsHTML = "";
    if (t.interchange) {
        const transferWait = t.interchange.depTime - t.interchange.arrTime;
        routeDetailsHTML = `<div style="display:flex; flex-direction:column; gap:8px; font-size:11.5px; line-height:1.5; color:#334155;">` +
            `<div style="display:flex; align-items:center; gap:6px; font-weight:800; color:var(--brand-primary); margin-bottom:2px;">🔄 Connection Guide</div>` +
            `<div><b>1. Board:</b> <span style="color:${t.interchange.leg1Color};font-weight:700;">${t.interchange.leg1Route}</span> at <b>${formatScheduleTime(t.dep)}</b></div>` +
            `<div><b>2. Arrive:</b> <b>${t.interchange.stationName}</b> at <b>${formatScheduleTime(t.interchange.arrTime)}</b></div>` +
            `<div style="background:#f1f5f9; padding:4px 8px; border-radius:4px; border-left:3px solid #64748b; font-weight:600; font-size:10.5px;">🚶 Transfer Platform (${transferWait} min wait)</div>` +
            `<div><b>3. Board:</b> <span style="color:${t.interchange.leg2Color};font-weight:700;">${t.interchange.leg2Route}</span> at <b>${formatScheduleTime(t.interchange.depTime)}</b></div>` +
            `<div><b>4. Reach:</b> Destination at <b>${formatScheduleTime(t.arr)}</b></div>` +
            `</div>`;
    } else {
        routeDetailsHTML = `<div style="font-size:12px; line-height:1.5; color:#334155;">` +
            `🚇 <b>Direct Train</b><br>` +
            `Board <span style="color:${t.color};font-weight:700;">${t.route}</span> heading to <b>${t.headsign}</b>.<br>` +
            `Departure: <b>${formatScheduleTime(t.dep)}</b><br>` +
            `Arrival: <b>${formatScheduleTime(t.arr)}</b>` +
            `</div>`;
    }

    let crowdsourcedInfoHTML = "";
    if (t.crowdsourced_delay) {
        crowdsourcedInfoHTML = `<div style="margin-top:10px; padding:6px 10px; background:#eff6ff; border-left:3px solid #3b82f6; border-radius:4px; font-size:10px; font-weight:600; color:#1e40af; line-height:1.4;">⏱️ Adjusted by user reports (Original departure: ${formatScheduleTime(t.original_dep)})</div>`;
    } else if (t.crowdsourced_new) {
        crowdsourcedInfoHTML = `<div style="margin-top:10px; padding:6px 10px; background:#f0fdf4; border-left:3px solid #22c55e; border-radius:4px; font-size:10px; font-weight:600; color:#166534; line-height:1.4;">✨ Added dynamically via multiple passenger reports</div>`;
    }

    const popup = document.createElement("div");
    popup.id = "scheduleDetailPopup";
    popup.style.cssText = "position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(15,23,42,0.6); display:flex; align-items:center; justify-content:center; z-index:11000; animation:fadeIn 0.2s;";
    popup.onclick = function (e) {
        if (e.target === popup) window.closeSchedulePopup();
    };

    popup.innerHTML = `<div style="background:white; border-radius:12px; border-top:4px solid ${t.color}; width:88%; max-width:320px; padding:16px; box-shadow:0 20px 25px -5px rgba(0,0,0,0.15); position:relative; animation:scaleUp 0.15s cubic-bezier(0.16, 1, 0.3, 1);">` +
        `<span onclick="window.closeSchedulePopup()" style="position:absolute; top:8px; right:14px; font-size:22px; font-weight:700; cursor:pointer; color:#94a3b8; user-select:none;">&times;</span>` +
        `<div style="display:flex; align-items:center; gap:8px; margin-bottom:12px; margin-top:4px;">` +
        `<span style="font-size:16px; font-weight:800; color:#0f172a;">${formatScheduleTime(t.dep)}</span>` +
        `${countdownHTML}` +
        `</div>` +
        `<div style="border-top:1px solid #f1f5f9; padding-top:10px;">` +
        `${routeDetailsHTML}` +
        `${crowdsourcedInfoHTML}` +
        `</div>` +
        `</div>`;

    document.body.appendChild(popup);
};

window.closeSchedulePopup = function () {
    const existing = document.getElementById("scheduleDetailPopup");
    if (existing) existing.remove();
};

window.toggleFullSchedule = function () {
    const el = document.getElementById("fullScheduleContainer");
    if (el.style.display === "none") {
        el.style.display = "block";
    } else {
        el.style.display = "none";
    }
};

window.getStationTiming = function () { window.showScheduleResults(); };
window.getMetroTiming = function () { window.showScheduleResults(); };
window.toggleTicketOptions = function (event) {
    if (event) event.stopPropagation();
    const options = document.getElementById("ticketOptions");

    if (screenStack.length > 1) {
        // Redirecting from a sub-screen: go back to home and force show the options
        while (screenStack.length > 1) {
            window.navigateBack();
        }
        if (options) {
            options.classList.add("show-ticket-options");
            options.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    } else {
        // Already on home screen: toggle the options (show/hide)
        if (options) {
            options.classList.toggle("show-ticket-options");
            if (options.classList.contains("show-ticket-options")) {
                options.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
    }
};

async function findNearestStation() {
    addMessage("📍 Fetching your location...", "bot");
    if (!navigator.geolocation) {
        addMessage("⚠️ Geolocation is not supported by your browser.", "bot");
        return;
    }
    navigator.geolocation.getCurrentPosition(async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        try {
            let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
            let response = await fetch(baseUrl + "/api/nearest_station", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Bypass-Tunnel-Reminder": "true"
                },
                body: JSON.stringify({ lat, lng })
            });
            if (response.ok) {
                let result = await response.json();
                if (result.stations && result.stations.length > 0) {
                    let html = "<b>📍 Nearest Stations:</b><br><br>";
                    result.stations.forEach((s, idx) => {
                        html += `<b>${idx + 1}. ${s.name}</b><br>`;
                        html += `   📏 ${s.distance_km} km | 🚶 ${s.walking_time_min} mins walking<br><br>`;
                    });
                    
                    const closest = result.stations[0];
                    html += `<div style="margin-top: 12px; padding: 10px; background: rgba(37, 99, 235, 0.1); border-left: 3px solid #2563eb; border-radius: 4px;">`;
                    html += `💡 <b>Recommendation:</b> You should take <b>${closest.name}</b> station. It is the closest to you, only <b>${closest.distance_km} km</b> away, taking approximately <b>${closest.walking_time_min} mins</b> to walk.`;
                    html += `<br><button class="quick-reply-btn" style="margin-top: 8px; width: 100%; border: 1px solid #2563eb; background: transparent; color: #2563eb;" onclick="showTripPlannerUI('${closest.name}')">Plan route from ${closest.name}</button>`;
                    html += `</div>`;
                    
                    addMessage(html, "bot");
                } else {
                    addMessage("⚠️ Failed to find nearest stations.", "bot");
                }
            } else {
                addMessage("⚠️ Failed to find nearest stations.", "bot");
            }
        } catch (e) {
            console.error(e);
            addMessage("⚠️ Network error while fetching nearest stations.", "bot");
        }
    }, (error) => {
        addMessage("⚠️ Please allow location access to find the nearest station.", "bot");
    });
}

// =========================================================================
// 🎟️ FARE CALCULATOR MODULE
// =========================================================================
window.showFareCalculator = function () {
    let html = `
    <div class="scroll-box">
        <div class="trip-details fare-results-theme" style="background: #1e293b; color: white; padding: 18px; border-radius: var(--border-radius-lg); font-family: var(--font-body); box-shadow: var(--shadow-md);">
            <h3 style="margin: 0 0 4px 0; font-family: var(--font-heading); color: white; font-size: 18px;">🎟️ Fare Calculator</h3>
            <p class="planner-subtitle" style="color: #94a3b8; margin: 0 0 16px 0; font-size: 12px;">Calculate fare, duration and distance between stations</p>
            
            <div class="planner-form" style="display: flex; flex-direction: column; gap: 12px;">
                <div class="input-group">
                    <span style="font-size: 11px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 6px;">FROM</span>
                    <div style="position: relative; display: flex; align-items: center;">
                        <span style="position: absolute; left: 12px; color: #94a3b8; font-size: 14px;">🔍</span>
                        <select class="fromStation planner-select" id="fareFromStation" style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); color: white; padding: 12px 12px 12px 36px; font-size: 14px; font-weight: 700; width: 100%; border-radius: var(--border-radius-sm); appearance: none; -webkit-appearance: none; cursor: pointer; outline: none;">
                            <option value="" style="background: #1e293b; color: white;">Select Source Station</option>
                            <optgroup label="🔵 Blue Line" style="background: #1e293b; color: white;">
                                ${blueLine.map(st => `<option value="${st}" style="background: #1e293b; color: white;">${st}</option>`).join("")}
                            </optgroup>
                            <optgroup label="🟢 Green Line" style="background: #1e293b; color: white;">
                                ${greenLine.map(st => `<option value="${st}" style="background: #1e293b; color: white;">${st}</option>`).join("")}
                            </optgroup>
                        </select>
                    </div>
                </div>
                
                <div class="swap-container" style="margin: 4px 0; display: flex; justify-content: center; align-items: center;">
                    <button type="button" class="swap-btn" onclick="window.swapPlannerStations('fareFromStation', 'fareToStation')" style="background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.15); color: white; border-radius: 50%; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 18px;" title="Swap Stations">⇅</button>
                </div>
                
                <div class="input-group">
                    <span style="font-size: 11px; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 6px;">TO</span>
                    <div style="position: relative; display: flex; align-items: center;">
                        <span style="position: absolute; left: 12px; color: #94a3b8; font-size: 14px;">🔍</span>
                        <select class="toStation planner-select" id="fareToStation" style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); color: white; padding: 12px 12px 12px 36px; font-size: 14px; font-weight: 700; width: 100%; border-radius: var(--border-radius-sm); appearance: none; -webkit-appearance: none; cursor: pointer; outline: none;">
                            <option value="" style="background: #1e293b; color: white;">Select Destination Station</option>
                            <optgroup label="🔵 Blue Line" style="background: #1e293b; color: white;">
                                ${blueLine.map(st => `<option value="${st}" style="background: #1e293b; color: white;">${st}</option>`).join("")}
                            </optgroup>
                            <optgroup label="🟢 Green Line" style="background: #1e293b; color: white;">
                                ${greenLine.map(st => `<option value="${st}" style="background: #1e293b; color: white;">${st}</option>`).join("")}
                            </optgroup>
                        </select>
                    </div>
                </div>
                
                <button onclick="window.calculateTrip(this)" class="search-route-btn" style="width: 100%; margin-top: 10px; background: var(--brand-gradient); color: white; font-weight: bold; border: none; height: 48px; border-radius: var(--border-radius-md); cursor: pointer;">
                    🎟️ Calculate Fare
                </button>
            </div>

            <!-- Inline results section styled like the second image -->
            <div id="fareResultsArea" style="display: none; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 20px; margin-top: 20px;">
                <div style="display: grid; grid-template-columns: repeat(4, 1fr); text-align: center; gap: 4px;">
                    <div>
                        <div style="font-size: 10px; font-weight: 800; color: #94a3b8; text-transform: uppercase; margin-bottom: 4px;">TOKEN FARE</div>
                        <div id="resTokenFare" style="font-size: 18px; font-weight: 800; color: white;">-</div>
                    </div>
                    <div>
                        <div style="font-size: 10px; font-weight: 800; color: #94a3b8; text-transform: uppercase; margin-bottom: 4px;">DISCOUNTED</div>
                        <div id="resDiscounted" style="font-size: 18px; font-weight: 800; color: white;">-</div>
                        <div style="font-size: 8px; color: #94a3b8; margin-top: 2px;">(SVP/SmartCard/QR)</div>
                    </div>
                    <div>
                        <div style="font-size: 10px; font-weight: 800; color: #94a3b8; text-transform: uppercase; margin-bottom: 4px;">DURATION</div>
                        <div id="resDuration" style="font-size: 18px; font-weight: 800; color: white;">-</div>
                    </div>
                    <div>
                        <div style="font-size: 10px; font-weight: 800; color: #94a3b8; text-transform: uppercase; margin-bottom: 4px;">TRANSFERS</div>
                        <div id="resTransfers" style="font-size: 18px; font-weight: 800; color: white;">-</div>
                    </div>
                </div>
            </div>
        </div>
    </div>
    `;
    document.getElementById("fareCalculatorBody").innerHTML = html;
    openScreen("fareCalculatorScreen");
};

// =========================================================================
// 🅿️ PARKING MODULE
// =========================================================================
const parkingData = {
    "Chennai International Airport": {
        twoWheeler: { capacity: 120, rate: "₹10 (3 hrs), then ₹5/hr", status: "available" },
        fourWheeler: { capacity: 40, rate: "₹30 (3 hrs), then ₹10/hr", status: "available" }
    },
    "Airport": {
        twoWheeler: { capacity: 120, rate: "₹10 (3 hrs), then ₹5/hr", status: "available" },
        fourWheeler: { capacity: 40, rate: "₹30 (3 hrs), then ₹10/hr", status: "available" }
    },
    "MGR Central": {
        twoWheeler: { capacity: 150, rate: "₹15 (3 hrs), then ₹5/hr", status: "limited" },
        fourWheeler: { capacity: 60, rate: "₹40 (3 hrs), then ₹15/hr", status: "limited" },
    },
    "Central": {
        twoWheeler: { capacity: 150, rate: "₹15 (3 hrs), then ₹5/hr", status: "limited" },
        fourWheeler: { capacity: 60, rate: "₹40 (3 hrs), then ₹15/hr", status: "limited" },
    },
    "Koyambedu": {
        twoWheeler: { capacity: 200, rate: "₹10 (3 hrs), then ₹5/hr", status: "available" },
        fourWheeler: { capacity: 80, rate: "₹30 (3 hrs), then ₹10/hr", status: "full" }
    },
    "Arignar Anna Alandur": {
        twoWheeler: { capacity: 100, rate: "₹10 (3 hrs), then ₹5/hr", status: "available" },
        fourWheeler: { capacity: 30, rate: "₹30 (3 hrs), then ₹10/hr", status: "available" }
    },
    "Alandur": {
        twoWheeler: { capacity: 100, rate: "₹10 (3 hrs), then ₹5/hr", status: "available" },
        fourWheeler: { capacity: 30, rate: "₹30 (3 hrs), then ₹10/hr", status: "available" }
    }
};

window.getParkingInfo = function (stationName) {
    if (parkingData[stationName]) {
        return parkingData[stationName];
    }

    let normTarget = normalizeStation(stationName);
    for (let key in parkingData) {
        if (normalizeStation(key) === normTarget) {
            return parkingData[key];
        }
    }

    let hash = stationName.length;
    let twoWheelStatus = hash % 3 === 0 ? "full" : (hash % 3 === 1 ? "limited" : "available");
    let fourWheelStatus = hash % 2 === 0 ? "available" : "limited";

    return {
        twoWheeler: {
            capacity: 50 + (hash * 4) % 100,
            rate: "₹10 (3 hrs), then ₹5/hr",
            status: twoWheelStatus
        },
        fourWheeler: {
            capacity: 20 + (hash * 2) % 40,
            rate: "₹30 (3 hrs), then ₹10/hr",
            status: fourWheelStatus
        }
    };
};

window.showParkingUI = function () {
    let html = `
    <div class="scroll-box">
        <div class="trip-planner-container">
            <h3>🅿️ Parking Information</h3>
            <p class="planner-subtitle">Check parking space availability and rates</p>
            
            <div class="planner-form">
                <div class="input-group">
                    <label>🚉 Select Station</label>
                    <select id="parkingStationSelect" class="planner-select">
                        <option value="">Select Station</option>
                        <optgroup label="Blue Line">
                            ${blueLine.map(st => `<option value="${st}">${st}</option>`).join("")}
                        </optgroup>
                        <optgroup label="Green Line">
                            ${greenLine.map(st => `<option value="${st}">${st}</option>`).join("")}
                        </optgroup>
                    </select>
                </div>
                
                <button onclick="window.checkParking()" class="search-route-btn" style="width: 100%; margin-top: 10px;">
                    Check Parking Availability
                </button>
            </div>
            
            <div id="parkingResultsContainer" style="margin-top: 16px;"></div>
        </div>
    </div>
    `;
    document.getElementById("parkingBody").innerHTML = html;
    openScreen("parkingScreen");
};

window.checkParking = async function () {
    const select = document.getElementById("parkingStationSelect");
    if (!select) return;
    const station = select.value;
    const resultsContainer = document.getElementById("parkingResultsContainer");
    if (!resultsContainer) return;

    if (!station) {
        alert("❌ Please select a station");
        return;
    }

    resultsContainer.innerHTML = `<div style="text-align: center; padding: 20px; font-size: 13px; color: var(--text-secondary);">⏳ Fetching live parking status...</div>`;

    // Local static fallback info
    const info = window.getParkingInfo(station);

    // Find contact number
    let phoneNum = "044-23792000";
    const stObj = stations.find(s => normalizeStation(s.name) === normalizeStation(station));
    if (stObj && stObj.phone) {
        phoneNum = stObj.phone;
    }

    // Helper functions for matching
    const normalizeStationNameForParking = (name) => {
        if (!name) return "";
        let n = name.toUpperCase().trim();
        n = n.replace(/PURATCHI\s+THALAIVAR\s+DR\.?\s*M\.?\s*G\.?\s*RAMACHANDRAN\s+/g, "");
        n = n.replace(/PURATCHI\s+THALAIVI\s+DR\.?\s*J\.?\s*JAYALALITHA\s+/g, "");
        n = n.replace(/ARIGNAR\s+ANNA\s+/g, "");
        n = n.replace(/MGR\s+/g, "");
        n = n.replace(/CHENNAI\s+CENTRAL/g, "CENTRAL");
        n = n.replace(/METRO/g, "");
        n = n.replace(/STATION/g, "");
        n = n.replace(/MEDICAL\s+COLLEGE/g, "");
        n = n.replace(/INTERNATIONAL/g, "");
        n = n.replace(/COLLEGE/g, "");
        n = n.replace(/THIRUVOTTRIYUR/g, "THIRUVOTRIYUR");
        n = n.replace(/WASHERMENPET/g, "WASHERMANPET");
        n = n.replace(/THEAGARAYA/g, "THIAGARAYA");
        n = n.replace(/[^A-Z0-9]/g, "");
        return n;
    };

    const findParkingMatch = (selectedName, apiData) => {
        const normSelect = normalizeStationNameForParking(selectedName);
        let match = apiData.find(item => normalizeStationNameForParking(item.stationName) === normSelect);
        if (match) return match;
        
        match = apiData.find(item => {
            let normApi = normalizeStationNameForParking(item.stationName);
            return normApi.includes(normSelect) || normSelect.includes(normApi);
        });
        return match;
    };

    const getStatusBadge = (colorName) => {
        const c = (colorName || "").toLowerCase();
        if (c === "green") {
            return `<span class="status-available" style="background: #d1fae5; color: #065f46; padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 700; display: inline-block;">🟢 Available</span>`;
        } else if (c === "orange" || c === "yellow") {
            return `<span class="status-limited" style="background: #fef3c7; color: #92400e; padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 700; display: inline-block;">🟡 Limited</span>`;
        } else if (c === "red") {
            return `<span class="status-full" style="background: #fee2e2; color: #991b1b; padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 700; display: inline-block;">🔴 Full</span>`;
        } else {
            return `<span style="background: #f1f5f9; color: #475569; padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 700; display: inline-block;">⚪ No Info</span>`;
        }
    };

    let liveInfo = null;
    try {
        let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
        const response = await fetch(baseUrl + "/api/parking/live");
        if (response.ok) {
            const apiData = await response.json();
            liveInfo = findParkingMatch(station, apiData);
        }
    } catch (e) {
        console.warn("Failed to fetch live parking, using fallback static data", e);
    }

    let bikeAvail, bikeCap, bikeStatusBg, carAvail, carCap, carStatusBg;
    let isLive = false;

    if (liveInfo) {
        isLive = true;
        bikeAvail = liveInfo.twoWheelerAvailable;
        bikeCap = liveInfo.twoWheelerCapacity;
        bikeStatusBg = liveInfo.twoWheelerBg;
        
        carAvail = liveInfo.threeNFourWheelerAvailable;
        carCap = liveInfo.threeNFourWheelerCapacity;
        carStatusBg = liveInfo.threeNFourWheelerBg;
    } else {
        // Fallback calculations
        bikeCap = info.twoWheeler.capacity;
        bikeAvail = info.twoWheeler.status === "full" ? 0 : (info.twoWheeler.status === "limited" ? Math.max(1, Math.floor(bikeCap * 0.15)) : Math.floor(bikeCap * 0.7));
        bikeStatusBg = info.twoWheeler.status === "available" ? "green" : (info.twoWheeler.status === "limited" ? "orange" : "red");

        carCap = info.fourWheeler.capacity;
        carAvail = info.fourWheeler.status === "full" ? 0 : (info.fourWheeler.status === "limited" ? Math.max(1, Math.floor(carCap * 0.15)) : Math.floor(carCap * 0.7));
        carStatusBg = info.fourWheeler.status === "available" ? "green" : (info.fourWheeler.status === "limited" ? "orange" : "red");
    }

    // Generate timestamp in format DD-MM-YYYY hh:mm AM/PM
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const formattedHours = String(hours).padStart(2, '0');
    const formattedTime = `${day}-${month}-${year} ${formattedHours}:${minutes} ${ampm}`;

    let html = `
    <div class="live-status-card" style="margin-top: 16px; padding: 18px; border-radius: var(--border-radius-md); background: white; border: 1px solid var(--border-color); box-shadow: var(--shadow-sm);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
            <div style="font-size: 16px; font-weight: 800; color: var(--brand-primary);">🅿️ ${station} Parking</div>
            ${isLive ? `<span style="font-size: 10px; background: #e0f2fe; color: #0369a1; padding: 2px 6px; border-radius: 4px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;">📡 Live status</span>` : `<span style="font-size: 10px; background: #f1f5f9; color: #64748b; padding: 2px 6px; border-radius: 4px; font-weight: 700; text-transform: uppercase;">Offline Data</span>`}
        </div>
        
        <!-- Bike Card -->
        <div style="background: #f8fafc; padding: 12px; border-radius: var(--border-radius-sm); border: 1px solid var(--border-color); margin-bottom: 12px;">
            <div style="font-weight: 700; color: var(--brand-primary); font-size: 14px; margin-bottom: 8px;">🏍️ Two Wheeler Parking</div>
            <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px;">
                <span>Available Slots</span>
                <b>${bikeAvail} / ${bikeCap}</b>
            </div>
            <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px;">
                <span>Daily Charges</span>
                <b>${info.twoWheeler.rate}</b>
            </div>
            <div class="live-arrival-info" style="display: flex; justify-content: space-between; font-size: 13px; align-items: center;">
                <span>Status</span>
                ${getStatusBadge(bikeStatusBg)}
            </div>
        </div>

        <!-- Car Card -->
        <div style="background: #f8fafc; padding: 12px; border-radius: var(--border-radius-sm); border: 1px solid var(--border-color); margin-bottom: 12px;">
            <div style="font-weight: 700; color: var(--brand-primary); font-size: 14px; margin-bottom: 8px;">🚗 Four Wheeler Parking</div>
            <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px;">
                <span>Available Slots</span>
                <b>${carAvail} / ${carCap}</b>
            </div>
            <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 13px;">
                <span>Daily Charges</span>
                <b>${info.fourWheeler.rate}</b>
            </div>
            <div class="live-arrival-info" style="display: flex; justify-content: space-between; font-size: 13px; align-items: center;">
                <span>Status</span>
                ${getStatusBadge(carStatusBg)}
            </div>
        </div>

        <!-- General Info -->
        <div style="border-top: 1px solid #f1f5f9; padding-top: 8px; margin-top: 12px; font-size: 12.5px; color: var(--text-secondary);">
            <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                <span>🕒 Operating Hours</span>
                <b>05:00 AM - 11:00 PM</b>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                <span>📅 Last Updated</span>
                <b>${formattedTime}</b>
            </div>
            <div style="display: flex; justify-content: space-between;">
                <span>📞 Contact Number</span>
                <b><a href="tel:${phoneNum}" style="color: var(--brand-secondary); text-decoration: none; font-weight: 600;">${phoneNum}</a></b>
            </div>
        </div>
    </div>
    `;
    resultsContainer.innerHTML = html;
};

// =========================================================================
// 🚇 LIVE TRAIN STATUS MODULE
// =========================================================================
function parseTimeString(timeStr) {
    const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!match) return null;
    let hours = parseInt(match[1]);
    let minutes = parseInt(match[2]);
    const ampm = match[3].toUpperCase();
    if (ampm === "PM" && hours !== 12) {
        hours += 12;
    }
    if (ampm === "AM" && hours === 12) {
        hours = 0;
    }
    return hours * 60 + minutes;
}

window.showLiveStatusUI = function () {
    let html = `
    <div class="scroll-box">
        <div class="trip-planner-container">
            <h3>🚇 Live Train Status</h3>
            <p class="planner-subtitle">Select a station to see real-time train arrivals</p>
            
            <div class="planner-form">
                <div class="input-group">
                    <label>🚉 Station Name</label>
                    <select id="liveStatusStationSelect" class="planner-select">
                        <option value="">Select Station</option>
                        <optgroup label="🔵 Blue Line">
                            ${blueLine.map(st => `<option value="${st}">${st}</option>`).join("")}
                        </optgroup>
                        <optgroup label="🟢 Green Line">
                            ${greenLine.map(st => `<option value="${st}">${st}</option>`).join("")}
                        </optgroup>
                    </select>
                </div>
                
                <button onclick="window.checkLiveStatus()" class="search-route-btn" style="width: 100%; margin-top: 10px;">
                    Check Live Status
                </button>
            </div>
            
            <div id="liveStatusResultsContainer" style="margin-top: 16px;"></div>
        </div>
    </div>
    `;
    document.getElementById("liveStatusBody").innerHTML = html;
    openScreen("liveStatusScreen");
};

window.checkLiveStatus = function () {
    const select = document.getElementById("liveStatusStationSelect");
    if (!select) return;
    const station = select.value;
    const resultsContainer = document.getElementById("liveStatusResultsContainer");
    if (!resultsContainer) return;

    if (!station) {
        alert("❌ Please select a station");
        return;
    }

    const today = new Date().getDay();
    const timings = getDynamicStationTimings(station, today);
    if (!timings) {
        resultsContainer.innerHTML = '<div class="feeder-empty-state">No live status available for this station.</div>';
        return;
    }

    const firstTrainMins = timings.firstTrainMins;
    const lastTrainMins = timings.lastTrainMins;

    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const currentSecond = now.getSeconds();
    const currentMinutesOfDay = currentHour * 60 + currentMinute;

    let isRunning = false;
    if (firstTrainMins !== null && lastTrainMins !== null) {
        if (currentMinutesOfDay >= firstTrainMins && currentMinutesOfDay <= lastTrainMins) {
            isRunning = true;
        }
    }

    if (!isRunning) {
        resultsContainer.innerHTML = `
        <div class="live-status-card" style="border-left: 4px solid #ef4444; padding: 16px;">
            <b style="color: #ef4444; font-size: 14px; display: block; margin-bottom: 6px;">🚇 Metro Closed</b>
            <p style="font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.5;">
                Metro services are currently closed for <b>${station}</b>.
            </p>
            <div style="display: flex; justify-content: space-between; font-size: 12px; margin-top: 10px; color: var(--text-secondary);">
                <span>First Train: <b>${timings.firstTrain}</b></span>
                <span>Last Train: <b>${timings.lastTrain}</b></span>
            </div>
        </div>
        `;
        return;
    }

    const currentSecondsOfDay = (currentHour * 3600) + (currentMinute * 60) + currentSecond;

    const cycleSeconds1 = currentSecondsOfDay % 420;
    let sec1 = 420 - cycleSeconds1;

    const cycleSeconds2 = (currentSecondsOfDay + 180) % 420;
    let sec2 = 420 - cycleSeconds2;

    const cycleSeconds3 = (currentSecondsOfDay + 90) % 420;
    let sec3 = 420 - cycleSeconds3;

    const cycleSeconds4 = (currentSecondsOfDay + 270) % 420;
    let sec4 = 420 - cycleSeconds4;

    const formatCountdown = (sec) => {
        if (sec < 30) {
            return `<b style="color: #10b981;">Arriving / Boarding</b>`;
        }
        let m = Math.floor(sec / 60);
        let s = sec % 60;
        return `<b>${m}m ${s}s</b>`;
    };

    let isBlue = blueLine.includes(station);
    let isGreen = greenLine.includes(station);

    let html = "";
    // Find next train departing
    let nextTrain = null;
    let nextTrainMinsAway = null;
    const stopId = getGTFSStopId(station);
    const departures = [];
    if (stopId) {
        for (const trip of gtfsTrips) {
            if (!trip.s.includes(today)) continue;
            const pattern = gtfsPatterns[trip.p];
            const idx = pattern.findIndex(x => x.id === stopId);
            if (idx === -1) continue;

            const offset = pattern[idx].o;
            const firstFreqStart = trip.f.length > 0 ? trip.f[0][0] : Infinity;
            if (trip.fd < firstFreqStart) {
                departures.push({ min: trip.fd + offset, route: trip.r, color: trip.c, headsign: trip.h });
            }
            for (const [start, end, headway] of trip.f) {
                let t = start;
                while (t <= end) {
                    departures.push({ min: t + offset, route: trip.r, color: trip.c, headsign: trip.h });
                    t += headway;
                }
            }
        }
        departures.sort((a, b) => a.min - b.min);

        // Find first future train
        for (const d of departures) {
            if (d.min >= currentMinutesOfDay) {
                nextTrain = d;
                nextTrainMinsAway = d.min - currentMinutesOfDay;
                break;
            }
        }
    }

    let nextTrainCardHtml = "";
    if (nextTrain) {
        nextTrainCardHtml = `
        <div style="background: #1e293b; color: white; border-radius: var(--border-radius-lg); padding: 18px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; box-shadow: var(--shadow-md);">
            <div>
                <div style="display: flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 800; color: #94a3b8; letter-spacing: 0.5px;">
                    <span style="width: 8px; height: 8px; border-radius: 50%; background: #10b981; display: inline-block;"></span>
                    NEXT TRAIN
                </div>
                <div style="font-size: 22px; font-weight: 800; margin: 6px 0 2px 0;">${formatScheduleTime(nextTrain.min)}</div>
                <div style="font-size: 12px; color: #10b981; font-weight: 700;">Via ${nextTrain.headsign}</div>
            </div>
            <div style="background: #10b981; color: white; font-size: 13px; font-weight: 800; padding: 6px 14px; border-radius: 20px;">
                ${nextTrainMinsAway} min
            </div>
        </div>
        `;
    } else {
        nextTrainCardHtml = `
        <div style="background: #1e293b; color: white; border-radius: var(--border-radius-lg); padding: 18px; text-align: center; margin-bottom: 15px;">
            <span style="color: #ef4444; font-weight: 700;">No more scheduled trains for today</span>
        </div>
        `;
    }

    // Generate full list of departures for this station
    let fullScheduleHtml = "";
    if (departures.length > 0) {
        fullScheduleHtml += `
        <div style="margin-top: 15px;">
            <button onclick="document.getElementById('liveFullScheduleList').classList.toggle('hidden-schedule');" class="metro-btn" style="width:100%; background:white; color:var(--text-primary); border:1px solid var(--border-color); box-shadow:var(--shadow-sm); display: flex; align-items: center; justify-content: center; gap: 8px;">
                📅 View Full Day Schedule
            </button>
            <div id="liveFullScheduleList" class="hidden-schedule" style="margin-top: 10px; max-height: 200px; overflow-y: auto; background: rgba(255, 255, 255, 0.03); border: 1px solid var(--border-color); border-radius: 8px; padding: 10px;">
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px;">
                    ${departures.map(d => {
            const isPast = currentMinutesOfDay > d.min;
            const chipClass = isPast ? "time-chip past" : "time-chip";
            return `<span class="${chipClass}" style="font-size: 11px; text-align: center;"><span class="chip-route-dot" style="background:${d.color}"></span>${formatScheduleTime(d.min)}</span>`;
        }).join("")}
                </div>
            </div>
        </div>
        `;
    }

    html = `
    ${nextTrainCardHtml}
    ${fullScheduleHtml}
    <div style="text-align: center; margin-top: 15px; font-size: 11px; color: var(--text-muted); display: flex; align-items: center; justify-content: center; gap: 6px;">
        <span class="spinner" style="width: 10px; height: 10px; border-width: 1px; border-color: var(--text-muted); border-top-color: transparent;"></span>
        <span>Auto-refreshing in real-time...</span>
    </div>
    `;

    resultsContainer.innerHTML = html;

    if (window.liveStatusInterval) {
        clearInterval(window.liveStatusInterval);
    }
    window.liveStatusInterval = setInterval(() => {
        const activeScreen = screenStack[screenStack.length - 1];
        const selectEl = document.getElementById("liveStatusStationSelect");
        if (activeScreen === "liveStatusScreen" && selectEl && selectEl.value === station) {
            window.checkLiveStatus();
        } else {
            clearInterval(window.liveStatusInterval);
            window.liveStatusInterval = null;
        }
    }, 1000);
};

// Ensure all variables are declared before initialization
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initChatbotApp);
} else {
    initChatbotApp();
}

let screenStack = ["homeScreen"];

window.openScreen = function (screenId) {
    const current = screenStack[screenStack.length - 1];
    if (current === screenId) return;

    const screenEl = document.getElementById(screenId);
    if (screenEl) {
        screenEl.classList.add("active");
        screenStack.push(screenId);
    }
}

window.navigateBack = function () {
    if (window.gpsWatchId) {
        navigator.geolocation.clearWatch(window.gpsWatchId);
        window.gpsWatchId = null;
    }
    if (screenStack.length > 1) {
        const currentId = screenStack.pop();
        const currentEl = document.getElementById(currentId);
        if (currentEl) {
            currentEl.classList.remove("active");
        }
        if (currentId === "liveStatusScreen" && window.liveStatusInterval) {
            clearInterval(window.liveStatusInterval);
            window.liveStatusInterval = null;
        }
    }
}

window.closeScreen = function () {
    if (window.liveStatusInterval) {
        clearInterval(window.liveStatusInterval);
        window.liveStatusInterval = null;
    }
    while (screenStack.length > 1) {
        window.navigateBack();
    }
}

window.openMetroModal = function (html, title) {
    const modal = document.getElementById("metroModal");
    const mTitle = document.getElementById("metroModalTitle");
    const mBody = document.getElementById("metroModalBody");
    if (modal && mTitle && mBody) {
        mTitle.innerHTML = title;
        mBody.innerHTML = html;
        modal.style.display = "flex";
    }
};

window.closeMetroModal = function () {
    const modal = document.getElementById("metroModal");
    if (modal) {
        modal.style.display = "none";
    }
};

// =========================================================================
// 🎒 MOCK DATABASE & NEW SCREEN FUNCTIONS
// =========================================================================

const mockLostItems = {
    "REF123": {
        referenceNumber: "REF123",
        status: "Searching",
        lastUpdated: "03-06-2026 11:30 AM",
        notes: "We have checked CCTV footage at Central station. Search is in progress."
    },
    "REF456": {
        referenceNumber: "REF456",
        status: "Found",
        lastUpdated: "02-06-2026 04:15 PM",
        notes: "Your black leather wallet has been recovered at Airport station. Please visit the station control room."
    },
    "REF789": {
        referenceNumber: "REF789",
        status: "Ready For Collection",
        lastUpdated: "01-06-2026 09:00 AM",
        notes: "Item is ready at Alandur Station. Bring your ID proof to collect it."
    }
};

window.showOthers = function () {
    let html = `
    <div class="scroll-box">
        <h3 style="margin-bottom: 4px;"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none" style="vertical-align:middle;margin-right:6px"><circle cx="5" cy="5" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="19" cy="19" r="2"/></svg>Others</h3>
        <p class="planner-subtitle" style="margin-bottom: 16px;">Additional metro services and info</p>
        
        <div class="submenu-item-card" onclick="window.showFacilities()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg></div>
                <div class="submenu-item-title">Station Facilities</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>
        
        <div class="submenu-item-card" onclick="window.showAccessibility()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8a2 2 0 0 0-2 2v4a2 2 0 0 0 4 0v-4a2 2 0 0 0-2-2z"/><path d="M8 14h8"/></svg></div>
                <div class="submenu-item-title">Accessibility Support</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>
        
        <div class="submenu-item-card" onclick="window.showServiceAlerts()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg></div>
                <div class="submenu-item-title">Service Alerts</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>
        
        <div class="submenu-item-card" onclick="window.showMetroGuide()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg></div>
                <div class="submenu-item-title">Metro Guide</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>
        
        <div class="submenu-item-card" onclick="window.showTicketRules()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg></div>
                <div class="submenu-item-title">Ticket Rules & Refunds</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>
    </div>
    `;
    document.getElementById("othersBody").innerHTML = html;
    openScreen("othersScreen");
};

window.showHelplineNumbers = function () {
    let html = `
    <div class="scroll-box">
        <h3>📞 Helpline Numbers</h3>
        <p class="planner-subtitle">Connect with CMRL assistance instantly</p>
        
        <div class="route-station" style="display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); padding: 16px; box-shadow: var(--shadow-sm);">
            <div>
                <span style="font-size: 11px; font-weight: 700; color: var(--text-secondary); text-transform: uppercase;">☎️ 24/7 General Helpline</span><br>
                <b style="font-size: 16px; font-weight: 800; color: var(--brand-primary); margin: 0;">1860-425-1515</b>
            </div>
            <button onclick="window.callNumber('18604251515')" class="metro-btn" style="margin: 0; padding: 10px 16px; border-radius: var(--border-radius-sm); font-size: 13px; font-weight: 700; width: auto;">
                Call
            </button>
        </div>
        
        <div class="route-station" style="display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); padding: 16px; box-shadow: var(--shadow-sm);">
            <div>
                <span style="font-size: 11px; font-weight: 700; color: var(--text-secondary); text-transform: uppercase;">🚺 Women’s Helpline</span><br>
                <b style="font-size: 16px; font-weight: 800; color: var(--brand-primary); margin: 0;">155370</b>
            </div>
            <button onclick="window.callNumber('155370')" class="metro-btn" style="margin: 0; padding: 10px 16px; border-radius: var(--border-radius-sm); font-size: 13px; font-weight: 700; width: auto; background: linear-gradient(135deg, #ec4899, #db2777); box-shadow: 0 4px 12px rgba(236, 72, 153, 0.25);">
                Call
            </button>
        </div>
        
        <div class="route-station" style="display: flex; align-items: center; gap: 14px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); padding: 16px; box-shadow: var(--shadow-sm);">
            <div style="font-size: 28px; background: #f0fdf4; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border-radius: 50%; color: #22c55e; flex-shrink: 0;">📧</div>
            <div>
                <span style="font-size: 11px; font-weight: 700; color: var(--text-secondary); text-transform: uppercase;">Support Email</span><br>
                <b style="font-size: 14px; font-weight: 700; color: var(--text-primary); margin: 0; word-break: break-all;">chennaimetrorail@cmrl.in</b>
            </div>
        </div>
        
        <div class="route-station" style="background: linear-gradient(135deg, #eef2ff, #e0e7ff); border: 1px solid rgba(10, 46, 255, 0.1); padding: 16px; border-radius: var(--border-radius-md);">
            <span style="font-size: 12px; font-weight: 700; color: var(--brand-secondary); display: block; margin-bottom: 6px;">💡 Need Immediate Help?</span>
            <p style="font-size: 13px; color: var(--text-secondary); line-height: 1.5; margin: 0;">You can also chat directly with our AI assistant or select 'Station Contact' to speak directly to a station agent.</p>
        </div>
    </div>
    `;
    document.getElementById("helplineNumbersBody").innerHTML = html;
    openScreen("helplineNumbersScreen");
};

window.showLostFoundMenu = function () {
    let html = `
    <div class="scroll-box">
        <h3 style="margin-bottom: 4px;"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:6px"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>Lost & Found</h3>
        <p class="planner-subtitle" style="margin-bottom: 16px;">Report missing belongings or track their status</p>
        
        <div class="submenu-item-card" onclick="window.showReportLostForm()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg></div>
                <div class="submenu-item-title">Report Lost Item</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>
        <div class="submenu-item-card" onclick="window.showTrackLostForm()">
            <div class="submenu-item-left">
                <div class="submenu-item-icon"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg></div>
                <div class="submenu-item-title">Track My Lost Item</div>
            </div>
            <div class="submenu-item-arrow">›</div>
        </div>

        <!-- Alandur Lost & Found Office Details -->
        <div style="margin-top: 24px; padding: 16px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-lg); box-shadow: var(--shadow-sm);">
            <h4 style="margin: 0 0 8px 0; font-family: var(--font-heading); font-size: 15px; color: var(--brand-primary); font-weight: 700; display: flex; align-items: center; gap: 8px;">
                🏢 Alandur Lost & Found Office
            </h4>
            <p style="font-size: 12.5px; color: var(--text-secondary); line-height: 1.5; margin: 0 0 12px 0;">
                A separate Lost and Found office is setup at Alandur metro station for proper storage of lost and found articles, disposal, and keeping records.
            </p>
            
            <div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px; border-bottom: 1px solid var(--border-color); padding-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; font-size: 13px;">
                    <span style="color: var(--text-secondary); font-weight: 500;">Contact Number:</span>
                    <a href="tel:04423792220" style="color: var(--brand-secondary); font-weight: 700; text-decoration: none;">044-23792220</a>
                </div>
                <div style="display: flex; justify-content: space-between; font-size: 13px;">
                    <span style="color: var(--text-secondary); font-weight: 500;">Customer Care:</span>
                    <a href="tel:18604251515" style="color: var(--brand-secondary); font-weight: 700; text-decoration: none;">1860-425-1515</a>
                </div>
                <div style="font-size: 13px; margin-top: 4px;">
                    <span style="color: var(--text-secondary); font-weight: 500; display: block; margin-bottom: 2px;">Address:</span>
                    <span style="color: var(--text-primary); font-weight: 600; line-height: 1.4; display: block;">
                        Alandur Metro Station<br>
                        Trichy - Chennai Highway, Alandur, Chennai, Tamil Nadu - 600016
                    </span>
                </div>
            </div>

            <h5 style="margin: 0 0 8px 0; font-family: var(--font-heading); font-size: 13px; color: var(--text-primary); font-weight: 700;">
                📢 Instruction to Commuters
            </h5>
            <ul style="margin: 0; padding-left: 18px; font-size: 12px; color: var(--text-secondary); display: flex; flex-direction: column; gap: 8px; line-height: 1.45;">
                <li>The passengers who lost their articles anywhere in chennai metro rail premises or trains, should approach customer care of the given station within 24 hours.</li>
                <li>After 24 hours passengers may collect their lost articles at alandur metro station lost and found office between 10 A.M to 5 P.M (as per official notice: 10 P.M to 5 P.M) all days except sundays.</li>
                <li>The Lost articles will be handed over to the Claimant/Passengers only after proper verification of his/her valid ID proof.</li>
                <li>Passenger/Claimant may also check their lost articles on CMRL Website : <a href="https://www.chennaimetrorail.org" target="_blank" style="color: var(--brand-secondary); text-decoration: none; font-weight: 600;">www.chennaimetrorail.org</a></li>
                <li>If the lost articles are not claimed within one month, the deposited lost articles at Lost and found office will be disposed off.</li>
            </ul>
        </div>
    </div>
    `;
    document.getElementById("lostFoundBody").innerHTML = html;
    openScreen("lostFoundScreen");
};

window.showReportLostForm = function () {
    let stationsList = [
        ...new Set([
            ...blueLine,
            ...greenLine
        ])
    ].sort();

    let html = `
    <div class="scroll-box">
        <div class="trip-planner-container">
            <h3>🎒 Report Lost Item</h3>
            <p class="planner-subtitle">Provide details to help us search for your item</p>
            
            <form id="lostFoundForm" onsubmit="window.handleLostFoundSubmit(event)" novalidate style="display: flex; flex-direction: column; gap: 14px;">
                <div class="input-group">
                    <label>👜 Lost Item Type *</label>
                    <select id="lfItemType" class="planner-select" required>
                        <option value="">Select Item Type</option>
                        <option value="Mobile Phone">Mobile Phone</option>
                        <option value="Wallet">Wallet</option>
                        <option value="Hand Bag">Hand Bag</option>
                        <option value="Backpack">Backpack</option>
                        <option value="Laptop">Laptop</option>
                        <option value="ID Card">ID Card</option>
                        <option value="Jewellery">Jewellery</option>
                        <option value="Documents">Documents</option>
                        <option value="Keys">Keys</option>
                        <option value="Other">Other</option>
                    </select>
                    <span class="lf-error-msg" id="lfItemTypeError">Please select the lost item type.</span>
                </div>

                <div class="input-group">
                    <label>📝 Item Details *</label>
                    <textarea id="lfItemDetails" placeholder="Describe color, brand, contents, etc." class="planner-select" style="height: 80px; font-family: inherit; resize: none; padding: 10px 12px;" required></textarea>
                    <span class="lf-error-msg" id="lfItemDetailsError">Please describe the item.</span>
                </div>

                <div class="input-group">
                    <label>🚉 Lost Place (Station) *</label>
                    <select id="lfPlace" class="planner-select" required>
                        <option value="">Select Station</option>
                        ${stationsList.map(st => `<option value="${st}">${st}</option>`).join("")}
                    </select>
                    <span class="lf-error-msg" id="lfPlaceError">Please select where it was lost.</span>
                </div>

                <div class="input-group">
                    <label>📅 Date & Time *</label>
                    <input type="datetime-local" id="lfDateTime" class="planner-select" style="font-family: inherit; padding-right: 14px;" required>
                    <span class="lf-error-msg" id="lfDateTimeError">Please select the date and time.</span>
                </div>

                <div class="input-group">
                    <label>ℹ️ Additional Notes (Optional)</label>
                    <textarea id="lfNotes" placeholder="Any other relevant details (e.g. train direction)..." class="planner-select" style="height: 60px; font-family: inherit; resize: none; padding: 10px 12px;"></textarea>
                </div>

                <button type="submit" class="search-route-btn" style="width: 100%; margin-top: 10px;" id="lfSubmitBtn">
                    Submit Report
                </button>
            </form>
        </div>
    </div>
    `;
    document.getElementById("reportLostBody").innerHTML = html;
    openScreen("reportLostScreen");
};

window.showTrackLostForm = function () {
    let html = `
    <div class="scroll-box">
        <div class="trip-planner-container">
            <h3>🎒 Track My Lost Item</h3>
            <p class="planner-subtitle">Enter your reference number to check status</p>
            
            <div class="planner-form">
                <div class="input-group">
                    <label>Reference Number</label>
                    <input type="text" id="trackRefNumber" placeholder="e.g. LF-20260603-1234" class="planner-select" style="background-image: none; padding-right: 14px;">
                </div>
                
                <button onclick="window.trackLostStatus()" class="search-route-btn" style="width: 100%; margin-top: 10px;">
                    Track Status
                </button>
            </div>
            
            <div id="trackResultContainer" style="margin-top: 16px;"></div>
        </div>
    </div>
    `;
    document.getElementById("trackLostBody").innerHTML = html;
    openScreen("trackLostScreen");
};


window.goToHelpScreen = function () {
    while (screenStack.length > 1 && screenStack[screenStack.length - 1] !== "helpScreen") {
        const currentId = screenStack.pop();
        const currentEl = document.getElementById(currentId);
        if (currentEl) {
            currentEl.classList.remove("active");
        }
    }
    if (screenStack[screenStack.length - 1] !== "helpScreen") {
        openScreen("helpScreen");
    }
};

window.showFeederRouteFinder = function () {
    try {
        console.log("[Feeder] Initializing UI...");
        var locations = getUniqueFeederLocations();
        var optionsHtml = '<option value="">Select Location</option>';
        for (var i = 0; i < locations.length; i++) {
            if (!locations[i]) continue;
            var loc = String(locations[i]);
            optionsHtml += '<option value="' + loc + '">' + loc + '</option>';
        }

        var feederId = "fdr_" + Math.random().toString(36).substr(2, 9);

        var html = '<div id="' + feederId + '" class="scroll-box">' +
            '<div class="trip-planner-container">' +
            '<h3>🚐 Feeder Services</h3>' +
            '<p class="planner-subtitle">Find the best feeder routes for your journey</p>' +
            '<div class="planner-form">' +
            '<div class="input-group">' +
            '<label>📍 From Location</label>' +
            '<select id="from-' + feederId + '" class="planner-select">' + optionsHtml + '</select>' +
            '</div>' +
            '<div class="swap-container">' +
            '<button id="swap-' + feederId + '" class="swap-btn" title="Swap Locations">⇅</button>' +
            '</div>' +
            '<div class="input-group">' +
            '<label>🏁 To Location</label>' +
            '<select id="to-' + feederId + '" class="planner-select">' + optionsHtml + '</select>' +
            '</div>' +
            '<button id="search-' + feederId + '" class="search-route-btn">' +
            '🔍 Find Feeder' +
            '</button>' +
            '</div>' +
            '<div id="results-' + feederId + '" class="feeder-results-container"></div>' +
            '</div>' +
            '</div>';

        document.getElementById("feederRouteFinderBody").innerHTML = html;
        openScreen("feederRouteFinderScreen");

        // Wait for DOM to register the new HTML
        setTimeout(function () {
            try {
                var searchBtn = document.getElementById("search-" + feederId);
                var swapBtn = document.getElementById("swap-" + feederId);
                var fromSel = document.getElementById("from-" + feederId);
                var toSel = document.getElementById("to-" + feederId);

                if (searchBtn) {
                    searchBtn.addEventListener("click", function (e) {
                        e.preventDefault();
                        window.handleFeederSearch(feederId);
                    });
                } else {
                    console.warn("[Feeder] Search button not found in DOM for ID", feederId);
                }

                if (swapBtn) {
                    swapBtn.addEventListener("click", function (e) {
                        e.preventDefault();
                        window.swapFeederLocations(feederId);
                    });
                }

                // Keyboard support for select elements
                var handleKeypress = function (e) {
                    if (e.key === "Enter" || e.keyCode === 13) {
                        e.preventDefault();
                        window.handleFeederSearch(feederId);
                    }
                };
                if (fromSel) fromSel.addEventListener("keypress", handleKeypress);
                if (toSel) toSel.addEventListener("keypress", handleKeypress);

                console.log("[Feeder] UI rendered and event listeners attached successfully");
            } catch (innerErr) {
                console.error("[Feeder] Error in event listener attachment:", innerErr);
            }
        }, 50);
    } catch (e) {
        console.error("[Feeder] Critical error during init:", e);
    }
};



// =========================================================================
// 🚉 STATION FACILITIES
// =========================================================================

window.showFacilities = function () {
    let stationsList = [
        ...new Set([
            ...blueLine,
            ...greenLine
        ])
    ].sort();

    let html = `
    <div class="scroll-box">
        <div class="trip-planner-container">
            <h3>🚉 Station Facilities</h3>
            <p class="planner-subtitle">Check facilities availability at any station</p>
            
            <div class="planner-form">
                <div class="input-group">
                    <label>Select Station</label>
                    <select id="facilityStationSelect" class="planner-select" onchange="window.checkFacilities()">
                        <option value="">Select Station</option>
                        ${stationsList.map(st => `<option value="${st}">${st}</option>`).join("")}
                    </select>
                </div>
            </div>
            
            <div id="facilityResultsContainer" style="margin-top: 16px;"></div>
        </div>
    </div>
    `;
    document.getElementById("facilitiesBody").innerHTML = html;
    openScreen("facilitiesScreen");
};

window.checkFacilities = function () {
    const select = document.getElementById("facilityStationSelect");
    if (!select) return;
    const station = select.value;
    const resultsContainer = document.getElementById("facilityResultsContainer");
    if (!resultsContainer) return;

    if (!station) {
        resultsContainer.innerHTML = "";
        return;
    }

    let hash = station.length;
    const getIndicator = (val) => val ? `<span class="facility-ok">🟢 Available</span>` : `<span class="facility-na">⚪ Not Available</span>`;

    resultsContainer.innerHTML = `
    <div class="live-status-card" style="padding: 16px; border-radius: var(--border-radius-md); background: white; border: 1px solid var(--border-color); box-shadow: var(--shadow-sm);">
        <div style="font-size: 15px; font-weight: 800; color: var(--brand-primary); margin-bottom: 12px;">${station} Amenities</div>
        
        <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 8px;">
            <span>🚻 Restroom</span>
            ${getIndicator(hash % 2 === 0)}
        </div>
        <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 8px; border-top: 1px solid #f1f5f9; padding-top: 8px;">
            <span>🛗 Lift</span>
            ${getIndicator(true)}
        </div>
        <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 8px; border-top: 1px solid #f1f5f9; padding-top: 8px;">
            <span> Escalator</span>
            ${getIndicator(hash % 3 !== 0)}
        </div>
        <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 8px; border-top: 1px solid #f1f5f9; padding-top: 8px;">
            <span>🏧 ATM</span>
            ${getIndicator(hash % 4 !== 0)}
        </div>
        <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 8px; border-top: 1px solid #f1f5f9; padding-top: 8px;">
            <span>🅿️ Parking</span>
            ${getIndicator(hash % 5 !== 0)}
        </div>
        <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 8px; border-top: 1px solid #f1f5f9; padding-top: 8px;">
            <span>🍔 Food Court</span>
            ${getIndicator(hash % 6 === 0 || station === "MGR Central" || station === "Koyambedu" || station === "Chennai International Airport")}
        </div>
        <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 8px; border-top: 1px solid #f1f5f9; padding-top: 8px;">
            <span>♿ Wheelchair Access</span>
            ${getIndicator(true)}
        </div>
    </div>
    `;
};

// =========================================================================
// ♿ ACCESSIBILITY SUPPORT
// =========================================================================

const stationWebsites = {
    "WIMCONAGARDEPOT": "https://chennaimetrorail.org/station-information/wimco-nagar-depot-metro/",
    "WIMCONAGAR": "https://chennaimetrorail.org/station-information/wimco-nagar-metro/",
    "THIRUVOTTRIYURTHERADI": "https://chennaimetrorail.org/station-information/thiruvottriyur-theradi-metro/",
    "TIRUVOTTIYURTHERADI": "https://chennaimetrorail.org/station-information/thiruvottriyur-theradi-metro/",
    "THIRUVOTTRIYUR": "https://chennaimetrorail.org/station-information/thiruvottriyur-metro/",
    "TIRUVOTTIYUR": "https://chennaimetrorail.org/station-information/thiruvottriyur-metro/",
    "KALADIPET": "https://chennaimetrorail.org/station-information/kaladipet-metro/",
    "TOLLGATE": "https://chennaimetrorail.org/station-information/tollgate-metro/",
    "NEWWASHERMANPET": "https://chennaimetrorail.org/station-information/new-washermanpet-metro/",
    "NEWWASHERMENPET": "https://chennaimetrorail.org/station-information/new-washermanpet-metro/",
    "TONDIARPET": "https://chennaimetrorail.org/station-information/tondiarpet-metro/",
    "SIRTHEAGARAYACOLLEGE": "https://chennaimetrorail.org/station-information/sir-theagaraya-college-metro/",
    "THEAGARAYACOLLEGE": "https://chennaimetrorail.org/station-information/sir-theagaraya-college-metro/",
    "WASHERMANPET": "https://chennaimetrorail.org/station-information/washermanpet-metro/",
    "WASHERMENPET": "https://chennaimetrorail.org/station-information/washermanpet-metro/",
    "MANNADI": "https://chennaimetrorail.org/station-information/mannadi-metro/",
    "HIGHCOURT": "https://chennaimetrorail.org/station-information/high-court-metro/",
    "MGRCENTRAL": "https://chennaimetrorail.org/station-information/puratchi-thalaivar-dr-m-g-ramachandran-central-metro/",
    "CENTRAL": "https://chennaimetrorail.org/station-information/puratchi-thalaivar-dr-m-g-ramachandran-central-metro/",
    "GOVERNMENTESTATE": "https://chennaimetrorail.org/station-information/government-estate-metro/",
    "LIC": "https://chennaimetrorail.org/station-information/lic-metro/",
    "THOUSANDLIGHTS": "https://chennaimetrorail.org/station-information/thousand-lights-metro/",
    "THOUSANDLIGHT": "https://chennaimetrorail.org/station-information/thousand-lights-metro/",
    "AGDMS": "https://chennaimetrorail.org/station-information/ag-dms-metro/",
    "TEYNAMPET": "https://chennaimetrorail.org/station-information/teynampet-metro/",
    "NANDANAM": "https://chennaimetrorail.org/station-information/nandanam/",
    "SAIDAPET": "https://chennaimetrorail.org/station-information/saidapet-metro/",
    "LITTLEMOUNT": "https://chennaimetrorail.org/station-information/little-mount-metro/",
    "GUINDY": "https://chennaimetrorail.org/station-information/guindy-metro/",
    "ALANDUR": "https://chennaimetrorail.org/station-information/arignar-anna-alandur-metro/",
    "ARIGNARANNAALANDUR": "https://chennaimetrorail.org/station-information/arignar-anna-alandur-metro/",
    "NANGANALLURROAD": "https://chennaimetrorail.org/station-information/nanganallur-road-metro/",
    "MEENAMBAKKAM": "https://chennaimetrorail.org/station-information/meenambakkam-metro/",
    "AIRPORT": "https://chennaimetrorail.org/station-information/chennai-airport-metro/",
    "CHENNAIINTERNATIONALAIRPORT": "https://chennaimetrorail.org/station-information/chennai-airport-metro/",
    "EGMORE": "https://chennaimetrorail.org/station-information/egmore-metro/",
    "NEHRUPARK": "https://chennaimetrorail.org/station-information/nehru-park-metro/",
    "KILPAUK": "https://chennaimetrorail.org/station-information/kilpauk-medical-college-metro/",
    "KILPAUKMEDICALCOLLEGE": "https://chennaimetrorail.org/station-information/kilpauk-medical-college-metro/",
    "PACHAIYAPPASCOLLEGE": "https://chennaimetrorail.org/station-information/pachaiyappas-college-metro/",
    "SHENOYNAGAR": "https://chennaimetrorail.org/station-information/shenoy-nagar-metro/",
    "ANNANAGAREAST": "https://chennaimetrorail.org/station-information/anna-nagar-east-metro/",
    "ANNANAGARTOWER": "https://chennaimetrorail.org/station-information/anna-nagar-tower-metro/",
    "THIRUMANGALAM": "https://chennaimetrorail.org/station-information/thirumangalam-metro/",
    "KOYAMBEDU": "https://chennaimetrorail.org/station-information/koyambedu-metro/",
    "CMBT": "https://chennaimetrorail.org/station-information/puratchi-thalaivi-dr-j-jayalalithaa-cmbt-metro/",
    "ARUMBAKKAM": "https://chennaimetrorail.org/station-information/arumbakkam-metro/",
    "VADAPALANI": "https://chennaimetrorail.org/station-information/vadapalani-metro/",
    "ASHOKNAGAR": "https://chennaimetrorail.org/station-information/ashok-nagar-metro/",
    "EKKATTUTHANGAL": "https://chennaimetrorail.org/station-information/ekkattuthangal-metro/",
    "STTHOMASMOUNT": "https://chennaimetrorail.org/station-information/st-thomas-mount-metro/"
};

window.selectedAccFeature = "";

window.showAccessibility = function () {
    let html = `
    <div class="scroll-box">
        <h3>♿ Accessibility Support</h3>
        <p class="planner-subtitle">Inclusive services for passengers with special needs. Select a feature below to view station-specific details.</p>
        
        <div id="acc-card-wheelchair" class="live-status-card" onclick="window.selectAccessibilityFeature('wheelchair')" style="padding: 16px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); box-shadow: var(--shadow-sm); cursor: pointer; transition: all 0.2s;">
            <div style="font-size: 14px; font-weight: 700; color: var(--brand-primary); margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center;">
                <span>♿ Wheelchair Assistance</span>
                <span class="acc-chevron" style="font-size: 16px; color: var(--text-secondary);">›</span>
            </div>
            <p style="font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.4;">Wheelchairs are available at all customer care centers. Tactile paths are laid throughout the station for visually impaired passengers.</p>
            
            <div id="acc-details-wheelchair" style="display: none; margin-top: 12px; border-top: 1px solid var(--border-color); padding-top: 12px;" onclick="event.stopPropagation()">
                <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px;">Select Metro Line:</p>
                <select class="acc-line-select" style="width: 100%; padding: 10px; border-radius: 8px; border: 1px solid var(--border-color); font-size: 13.5px; background: white; color: #1e293b; outline: none; margin-bottom: 12px;" onchange="window.filterAccStations('wheelchair', this.value)">
                     <option value="">-- Choose Line --</option>
                     <option value="Blue Line">Blue Line</option>
                     <option value="Green Line">Green Line</option>
                </select>
                <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px; display: none;" id="acc-label-wheelchair">Choose a station to view wheelchair assistance availability:</p>
                <select class="acc-station-select" id="acc-select-wheelchair" style="width: 100%; padding: 10px; border-radius: 8px; border: 1px solid var(--border-color); font-size: 13.5px; background: white; color: #1e293b; outline: none; margin-bottom: 12px; display: none;" onchange="window.updateAccessibilityStationDetails('wheelchair', this.value)">
                     <option value="">-- Select Station --</option>
                </select>
                <div id="acc-result-wheelchair" style="min-height: 20px; font-size: 13px; line-height: 1.4; color: #334155;"></div>
            </div>
        </div>
        
        <div id="acc-card-lift" class="live-status-card" onclick="window.selectAccessibilityFeature('lift')" style="padding: 16px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); box-shadow: var(--shadow-sm); cursor: pointer; transition: all 0.2s;">
            <div style="font-size: 14px; font-weight: 700; color: var(--brand-primary); margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center;">
                <span>🛗 Lift Availability</span>
                <span class="acc-chevron" style="font-size: 16px; color: var(--text-secondary);">›</span>
            </div>
            <p style="font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.4;">Every station is equipped with elevators connecting street level, concourse, and platforms, with braille-coded buttons and audio announcements.</p>
            
            <div id="acc-details-lift" style="display: none; margin-top: 12px; border-top: 1px solid var(--border-color); padding-top: 12px;" onclick="event.stopPropagation()">
                <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px;">Select Metro Line:</p>
                <select class="acc-line-select" style="width: 100%; padding: 10px; border-radius: 8px; border: 1px solid var(--border-color); font-size: 13.5px; background: white; color: #1e293b; outline: none; margin-bottom: 12px;" onchange="window.filterAccStations('lift', this.value)">
                     <option value="">-- Choose Line --</option>
                     <option value="Blue Line">Blue Line</option>
                     <option value="Green Line">Green Line</option>
                </select>
                <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px; display: none;" id="acc-label-lift">Choose a station to view elevator & lift details:</p>
                <select class="acc-station-select" id="acc-select-lift" style="width: 100%; padding: 10px; border-radius: 8px; border: 1px solid var(--border-color); font-size: 13.5px; background: white; color: #1e293b; outline: none; margin-bottom: 12px; display: none;" onchange="window.updateAccessibilityStationDetails('lift', this.value)">
                     <option value="">-- Select Station --</option>
                </select>
                <div id="acc-result-lift" style="min-height: 20px; font-size: 13px; line-height: 1.4; color: #334155;"></div>
            </div>
        </div>
        
        <div id="acc-card-toilet" class="live-status-card" onclick="window.selectAccessibilityFeature('toilet')" style="padding: 16px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); box-shadow: var(--shadow-sm); cursor: pointer; transition: all 0.2s;">
            <div style="font-size: 14px; font-weight: 700; color: var(--brand-primary); margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center;">
                <span>🚻 Accessible Toilets</span>
                <span class="acc-chevron" style="font-size: 16px; color: var(--text-secondary);">›</span>
            </div>
            <p style="font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.4;">Dedicated wide-access restrooms with support rails are present at both the concourse level and public areas at all metro stations.</p>
            
            <div id="acc-details-toilet" style="display: none; margin-top: 12px; border-top: 1px solid var(--border-color); padding-top: 12px;" onclick="event.stopPropagation()">
                <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px;">Select Metro Line:</p>
                <select class="acc-line-select" style="width: 100%; padding: 10px; border-radius: 8px; border: 1px solid var(--border-color); font-size: 13.5px; background: white; color: #1e293b; outline: none; margin-bottom: 12px;" onchange="window.filterAccStations('toilet', this.value)">
                     <option value="">-- Choose Line --</option>
                     <option value="Blue Line">Blue Line</option>
                     <option value="Green Line">Green Line</option>
                </select>
                <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px; display: none;" id="acc-label-toilet">Choose a station to view restroom info:</p>
                <select class="acc-station-select" id="acc-select-toilet" style="width: 100%; padding: 10px; border-radius: 8px; border: 1px solid var(--border-color); font-size: 13.5px; background: white; color: #1e293b; outline: none; margin-bottom: 12px; display: none;" onchange="window.updateAccessibilityStationDetails('toilet', this.value)">
                     <option value="">-- Select Station --</option>
                </select>
                <div id="acc-result-toilet" style="min-height: 20px; font-size: 13px; line-height: 1.4; color: #334155;"></div>
            </div>
        </div>
        
        <div id="acc-card-priority" class="live-status-card" onclick="window.selectAccessibilityFeature('priority')" style="padding: 16px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); box-shadow: var(--shadow-sm); cursor: pointer; transition: all 0.2s;">
            <div style="font-size: 14px; font-weight: 700; color: var(--brand-primary); margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center;">
                <span>🤝 Priority Assistance</span>
                <span class="acc-chevron" style="font-size: 16px; color: var(--text-secondary);">›</span>
            </div>
            <p style="font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.4;">You can request help from the station staff for boarding support. Priority seating is marked on all trains.</p>
            
            <div id="acc-details-priority" style="display: none; margin-top: 12px; border-top: 1px solid var(--border-color); padding-top: 12px;" onclick="event.stopPropagation()">
                <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px;">Select Metro Line:</p>
                <select class="acc-line-select" style="width: 100%; padding: 10px; border-radius: 8px; border: 1px solid var(--border-color); font-size: 13.5px; background: white; color: #1e293b; outline: none; margin-bottom: 12px;" onchange="window.filterAccStations('priority', this.value)">
                     <option value="">-- Choose Line --</option>
                     <option value="Blue Line">Blue Line</option>
                     <option value="Green Line">Green Line</option>
                </select>
                <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 8px; display: none;" id="acc-label-priority">Choose a station to view helpline and staff boarding support:</p>
                <select class="acc-station-select" id="acc-select-priority" style="width: 100%; padding: 10px; border-radius: 8px; border: 1px solid var(--border-color); font-size: 13.5px; background: white; color: #1e293b; outline: none; margin-bottom: 12px; display: none;" onchange="window.updateAccessibilityStationDetails('priority', this.value)">
                     <option value="">-- Select Station --</option>
                </select>
                <div id="acc-result-priority" style="min-height: 20px; font-size: 13px; line-height: 1.4; color: #334155;"></div>
            </div>
        </div>
    </div>
    `;
    document.getElementById("accessibilityBody").innerHTML = html;
    openScreen("accessibilityScreen");
};

window.filterAccStations = function (featureKey, lineValue) {
    const select = document.getElementById(`acc-select-${featureKey}`);
    const label = document.getElementById(`acc-label-${featureKey}`);
    const resultDiv = document.getElementById(`acc-result-${featureKey}`);
    if (!select) return;
    
    resultDiv.innerHTML = "";
    
    if (!lineValue) {
        select.style.display = "none";
        if (label) label.style.display = "none";
        select.value = "";
        return;
    }
    
    select.innerHTML = '<option value="">-- Select Station --</option>';
    
    const uniqueStations = [];
    const seenNorms = new Set();
    stations.forEach(st => {
        let norm = normalizeStation(st.name);
        if (!seenNorms.has(norm)) {
            let isBlue = blueLine.includes(st.name) || st.name === "Alandur" || st.name === "MGR Central" || st.name === "Central" || st.name === "Arignar Anna Alandur";
            let isGreen = greenLine.includes(st.name) || st.name === "Alandur" || st.name === "MGR Central" || st.name === "Central" || st.name === "Arignar Anna Alandur";
            
            if ((lineValue === "Blue Line" && isBlue) || (lineValue === "Green Line" && isGreen)) {
                seenNorms.add(norm);
                uniqueStations.push(st);
            }
        }
    });
    
    uniqueStations.sort((a, b) => a.name.localeCompare(b.name));
    uniqueStations.forEach(st => {
        const opt = document.createElement('option');
        opt.value = st.name;
        opt.innerText = st.name;
        select.appendChild(opt);
    });
    
    select.style.display = "block";
    if (label) label.style.display = "block";
};

window.selectAccessibilityFeature = function (featureKey) {
    window.selectedAccFeature = featureKey;

    const cards = ['wheelchair', 'lift', 'toilet', 'priority'];
    cards.forEach(c => {
        const card = document.getElementById(`acc-card-${c}`);
        const panel = document.getElementById(`acc-details-${c}`);
        const chevron = card ? card.querySelector('.acc-chevron') : null;
        if (c === featureKey) {
            if (panel.style.display === 'block') {
                panel.style.display = 'none';
                card.style.borderColor = 'var(--border-color)';
                card.style.background = 'white';
                if (chevron) chevron.innerText = '›';
            } else {
                panel.style.display = 'block';
                card.style.borderColor = 'var(--brand-primary)';
                card.style.background = '#f0f4ff';
                if (chevron) chevron.innerText = '▼';
            }
        } else {
            if (panel) panel.style.display = 'none';
            if (card) {
                card.style.borderColor = 'var(--border-color)';
                card.style.background = 'white';
            }
            if (chevron) chevron.innerText = '›';
        }
    });
};

window.updateAccessibilityStationDetails = async function (featureKey, stationName) {
    const resultDiv = document.getElementById(`acc-result-${featureKey}`);
    if (!stationName) {
        resultDiv.innerHTML = '';
        return;
    }

    resultDiv.innerHTML = '<div class="typing-dot" style="margin: 8px auto;"></div>';

    try {
        let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
        let response = await fetch(baseUrl + "/api/station/details", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Bypass-Tunnel-Reminder": "true"
            },
            body: JSON.stringify({ station: stationName })
        });

        if (!response.ok) throw new Error("Details not found");
        let details = await response.json();

        let lineText = details.line_color ? `${details.line_color} Line` : '';
        let headerColor = details.line_color === 'Blue' ? '#2563eb' : (details.line_color === 'Green' ? '#16a34a' : 'var(--brand-primary)');

        let html = `
        <div style="margin-top: 10px; margin-bottom: 8px; font-weight: 700; font-size: 14px; color: ${headerColor}; display: flex; align-items: center; gap: 6px;">
            📍 ${details.station_name} (${lineText})
        </div>
        `;

        if (featureKey === 'wheelchair') {
            html += `<div style="background: white; border: 1px solid var(--border-color); border-radius: 8px; padding: 12px; margin-bottom: 12px; margin-top: 8px;">`;
            html += `<div style="font-weight: 600; color: #0f172a; margin-bottom: 6px;">♿ Availability Status</div>`;
            html += `<p style="margin: 0 0 8px 0; color: var(--text-secondary); font-size: 13px;">Wheelchair assistance is fully supported at this station. Staff at the Customer Care counter can provide passenger assistance on request.</p>`;

            const wheelchairEnts = details.entrances.filter(e => {
                if (e.accessibilities && e.accessibilities.length > 0) {
                    return e.accessibilities.some(acc => (acc.toLowerCase().includes('wheel-chair') || acc.toLowerCase().includes('wheelchair')) && acc.toLowerCase().includes('yes'));
                }
                return (e.desc.toLowerCase().includes('wheelchair') || e.desc.toLowerCase().includes('wheel-chair') || e.desc.toLowerCase().includes('ramp')) && e.desc.toLowerCase().includes('yes');
            });
            if (wheelchairEnts.length > 0) {
                html += `<div style="font-weight: 600; color: #0f172a; margin-top: 10px; margin-bottom: 6px; font-size: 13px;">Accessible Entrances:</div>`;
                html += `<ul style="margin: 0; padding-left: 20px; color: var(--text-secondary); font-size: 13px;">`;
                wheelchairEnts.forEach(e => {
                    html += `<li><strong>${e.name}</strong>: ${e.desc}</li>`;
                });
                html += `</ul>`;
            }
            html += `</div>`;
        } else if (featureKey === 'lift') {
            html += `<div style="background: white; border: 1px solid var(--border-color); border-radius: 8px; padding: 12px; margin-bottom: 12px; margin-top: 8px;">`;
            html += `<div style="font-weight: 600; color: #0f172a; margin-bottom: 6px;">🛗 Lifts & Elevators</div>`;

            const liftEnts = details.entrances.filter(e => {
                if (e.accessibilities && e.accessibilities.length > 0) {
                    return e.accessibilities.some(acc => acc.toLowerCase().includes('lift') && acc.toLowerCase().includes('yes'));
                }
                return e.has_lift || e.desc.toLowerCase().includes('lift');
            });
            if (liftEnts.length > 0) {
                html += `<p style="margin: 0 0 8px 0; color: var(--text-secondary); font-size: 13px;">Elevators connect street level to concourse and platforms. Active lifts are available at the following locations:</p>`;
                html += `<ul style="margin: 0; padding-left: 20px; color: var(--text-secondary); font-size: 13px;">`;
                liftEnts.forEach(e => {
                    html += `<li><strong>${e.name}</strong>: ${e.desc}</li>`;
                });
                html += `</ul>`;
            } else {
                html += `<p style="margin: 0; color: var(--text-secondary); font-size: 13px;">Lift services connect street, concourse, and platforms. Please look for directional signs or contact station staff.</p>`;
            }
            html += `</div>`;
        } else if (featureKey === 'toilet') {
            const hasRestroom = details.facilities.some(f => f.toLowerCase().includes('restroom') || f.toLowerCase().includes('toilet'));
            html += `<div style="background: white; border: 1px solid var(--border-color); border-radius: 8px; padding: 12px; margin-bottom: 12px; margin-top: 8px;">`;
            html += `<div style="font-weight: 600; color: #0f172a; margin-bottom: 6px;">🚻 Restroom Facilities</div>`;
            if (hasRestroom) {
                html += `<p style="margin: 0; color: var(--text-secondary); font-size: 13px;">Accessible, wide-access restrooms with grab rails are available on the Concourse Level (both paid and unpaid areas).</p>`;
            } else {
                html += `<p style="margin: 0; color: var(--text-secondary); font-size: 13px;">Restrooms are available on the concourse level. Please request station staff for access to wide-door accessible units.</p>`;
            }
            html += `</div>`;
        } else if (featureKey === 'priority') {
            html += `<div style="background: white; border: 1px solid var(--border-color); border-radius: 8px; padding: 12px; margin-bottom: 12px; margin-top: 8px;">`;
            html += `<div style="font-weight: 600; color: #0f172a; margin-bottom: 6px;">🤝 Help and Helpline Details</div>`;
            html += `<p style="margin: 0 0 8px 0; color: var(--text-secondary); font-size: 13px;">Dedicated staff members are on standby to assist senior citizens, pregnant women, and passengers with reduced mobility. Priority seating is available inside all train cars.</p>`;
            if (details.contact) {
                html += `<p style="margin: 8px 0 0 0; color: #0f172a; font-size: 13px;">📞 <strong>Station Helpline:</strong> <a href="tel:${details.contact}" style="color: var(--brand-primary); text-decoration: none; font-weight: 600;">${details.contact}</a></p>`;
            }
            html += `</div>`;
        }

        // Attach enriched information from Excel sheet
        if (details.excel_info && Object.keys(details.excel_info).length > 0) {
            let excel = details.excel_info;
            html += `
            <div style="background: #f8fafc; border: 1px dashed var(--border-color); border-radius: 8px; padding: 12px; margin-top: 10px; font-size: 12px; color: var(--text-secondary);">
                <div style="font-weight: 700; color: var(--brand-primary); margin-bottom: 6px; display: flex; align-items: center; gap: 4px;">
                    ℹ️ Station Info
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 6px;">
                    <div><strong>Station Code:</strong> ${excel.station_code || 'N/A'}</div>
                    <div><strong>Structure:</strong> ${excel.structure_type || 'N/A'}</div>
                    <div><strong>Platform Type:</strong> ${excel.platform_type || 'N/A'}</div>
                    <div><strong>Tracks:</strong> ${excel.no_of_tracks || 'N/A'}</div>
                    <div><strong>Opened:</strong> ${excel.date_opened || 'N/A'}</div>
                    <div><strong>Location:</strong> ${excel.location_area || 'N/A'}</div>
                </div>
                ${excel.connections_remarks ? `<div style="margin-top: 4px; border-top: 1px solid #e2e8f0; padding-top: 4px; line-height: 1.4;"><strong>Remarks:</strong> ${excel.connections_remarks}</div>` : ''}
                <div style="display: flex; gap: 12px; margin-top: 8px;">
                     ${excel.wikipedia_url ? `<a href="${excel.wikipedia_url}" target="_blank" onclick="window.open('${excel.wikipedia_url}', '_blank'); return false;" style="color: #2563eb; text-decoration: underline; font-weight: 600;">Wikipedia</a>` : ''}
                     ${excel.cmrl_official_url ? `<a href="${excel.cmrl_official_url}" target="_blank" onclick="window.open('${excel.cmrl_official_url}', '_blank'); return false;" style="color: #2563eb; text-decoration: underline; font-weight: 600;">Official Station Page</a>` : ''}
                </div>
            </div>
            `;
        }

        resultDiv.innerHTML = html;

    } catch (e) {
        console.error("Error fetching station accessibility details:", e);
        resultDiv.innerHTML = '<span style="color: #ef4444;">Failed to load station details. Please check connection.</span>';
    }
};

// =========================================================================
// 🔔 SERVICE ALERTS
// =========================================================================

window.showServiceAlerts = async function (stationName = "") {
    // Show loading state first
    document.getElementById("alertsBody").innerHTML = `<div class="scroll-box"><h3>Service Alerts</h3><p>Loading real-time updates...</p></div>`;
    openScreen("alertsScreen");

    let url = "/api/alerts";
    if (stationName) {
        url += `?station=${encodeURIComponent(stationName)}`;
    }

    try {
        let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
        const response = await fetch(baseUrl + url);
        if (!response.ok) throw new Error("API error");
        const data = await response.json();

        let html = `
        <div class="scroll-box">
            <h3>🔔 Service Alerts</h3>
            <p class="planner-subtitle">${stationName ? `Real-time updates for ${stationName}` : 'Live network updates and announcements'}</p>
        `;

        if (!data.alerts || data.alerts.length === 0) {
            html += `
            <div class="live-status-card" style="padding: 16px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); box-shadow: var(--shadow-sm); border-left: 4px solid #10b981;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <span style="font-size: 14px; font-weight: 700; color: #047857;">🟢 Normal Operations</span>
                    <span style="font-size: 11px; color: var(--text-secondary);">Live</span>
                </div>
                <p style="font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.4;">No active disruptions or warnings reported for this station.</p>
            </div>
            `;
        } else {
            data.alerts.forEach(alert => {
                let borderCol = "#10b981"; // green
                let textCol = "#047857";
                let icon = "🟢";
                
                if (alert.status === "warning") {
                    borderCol = "#f59e0b"; // orange
                    textCol = "#d97706";
                    icon = "⚠️";
                } else if (alert.status === "danger" || alert.status === "critical") {
                    borderCol = "#ef4444"; // red
                    textCol = "#dc2626";
                    icon = "🚨";
                } else if (alert.status === "info") {
                    borderCol = "#3b82f6"; // blue
                    textCol = "#1d4ed8";
                    icon = "ℹ️";
                }

                html += `
                <div class="live-status-card" style="padding: 16px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); box-shadow: var(--shadow-sm); border-left: 4px solid ${borderCol};">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                        <span style="font-size: 14px; font-weight: 700; color: ${textCol};">${icon} ${alert.title}</span>
                        <span style="font-size: 11px; color: var(--text-secondary);">${alert.timestamp || 'Live'}</span>
                    </div>
                    <p style="font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.4;">${alert.message}</p>
                    ${alert.station !== 'All' ? `<div style="font-size: 11px; color: var(--text-muted); margin-top: 8px; font-weight: 600;">Affected Stop: ${alert.station}</div>` : ''}
                </div>
                `;
            });
        }

        // Add a station search/filter box inside the alerts view
        html += `
        <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--border-color);">
            <label style="font-size: 12px; font-weight: 700; color: var(--text-secondary); display: block; margin-bottom: 6px;">Check specific station alerts:</label>
            <div style="display: flex; gap: 8px;">
                <input type="text" id="alertStationInput" placeholder="Enter station name..." style="flex: 1; height: 38px; border: 1px solid var(--border-color); border-radius: 20px; padding: 0 14px; font-size: 13px; outline: none; background: #f8fafc;" value="${stationName}">
                <button onclick="window.showServiceAlerts(document.getElementById('alertStationInput').value)" style="height: 38px; padding: 0 16px; background: var(--brand-gradient); color: white; border: none; border-radius: 20px; font-size: 13px; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center;">Search</button>
            </div>
            ${stationName ? `<button onclick="window.showServiceAlerts('')" style="display: block; margin-top: 8px; background: transparent; border: none; color: var(--brand-secondary); font-size: 12px; font-weight: 700; cursor: pointer; padding: 0;">Show all alerts</button>` : ''}
        </div>
        </div>
        `;
        document.getElementById("alertsBody").innerHTML = html;

    } catch (e) {
        console.error(e);
        document.getElementById("alertsBody").innerHTML = `<div class="scroll-box"><h3>Service Alerts</h3><p style="color: #ef4444;">Failed to load real-time alerts. Please try again.</p></div>`;
    }
};

// =========================================================================
// 📖 METRO GUIDE
// =========================================================================

window.showMetroGuide = function () {
    let html = `
    <div class="scroll-box">
        <h3>📖 Metro Guide</h3>
        <p class="planner-subtitle">Step-by-step guidance for a smooth transit</p>
        
        <div class="guide-accordion">
            <div class="accordion-item">
                <div class="accordion-header" onclick="window.toggleAccordion(this)">
                    <span>🎟️ How to Buy Ticket</span>
                    <span class="chevron">▼</span>
                </div>
                <div class="accordion-content">
                    You can purchase tickets in multiple ways:<br>
                    1. **Token/QR Paper Ticket**: Available at station ticket kiosks and vending machines (TVMs).<br>
                    2. **QR Mobile Ticket**: Book via WhatsApp, Paytm, or the official CMRL mobile app.<br>
                    3. **Smart Card**: Buy at the ticket counter and tap to enter/exit.
                </div>
            </div>
            
            <div class="accordion-item">
                <div class="accordion-header" onclick="window.toggleAccordion(this)">
                    <span>💳 How to Use NCMC</span>
                    <span class="chevron">▼</span>
                </div>
                <div class="accordion-content">
                    National Common Mobility Cards (NCMC) work seamlessly across CMRL:<br>
                    1. Tap your NCMC at the entry gates; a minimum balance of ₹10 is required.<br>
                    2. Tap again at your destination exit gate. The fare is auto-deducted, giving you a 20% discount on fare!
                </div>
            </div>

            <div class="accordion-item">
                <div class="accordion-header" onclick="window.toggleAccordion(this)">
                    <span>📱 How to Use QR Ticket</span>
                    <span class="chevron">▼</span>
                </div>
                <div class="accordion-content">
                    QR tickets are generated dynamically for single-journey passengers:<br>
                    1. Open your QR ticket on your phone or use the printed paper ticket.<br>
                    2. Align the QR code with the reader scan window on the automatic fare collection (AFC) entry gate. Scan again on exit.
                </div>
            </div>

            <div class="accordion-item">
                <div class="accordion-header" onclick="window.toggleAccordion(this)">
                    <span>🔄 How to Change Lines</span>
                    <span class="chevron">▼</span>
                </div>
                <div class="accordion-content">
                    You can change between the Blue Line and the Green Line without exiting gates at:<br>
                    1. **Alandur (Interchange)**: Multi-level platform. Simply walk to the upper/lower level platforms as per overhead signage.<br>
                    2. **MGR Central (Interchange)**: Sits at the intersection of both lines. Follow the green/blue floor arrows to transition.
                </div>
            </div>

            <div class="accordion-item">
                <div class="accordion-header" onclick="window.toggleAccordion(this)">
                    <span>🛡️ Metro Travel Rules</span>
                    <span class="chevron">▼</span>
                </div>
                <div class="accordion-content">
                    Please follow the official CMRL code of conduct:<br>
                    1. Standing beyond the yellow platform safety line is strictly prohibited.<br>
                    2. Eating, drinking, smoking, and littering are not allowed inside trains and platforms.<br>
                    3. Cooperate with security staff during baggage checking and scans.
                </div>
            </div>
        </div>
    </div>
    `;
    document.getElementById("guideBody").innerHTML = html;
    openScreen("guideScreen");
};

window.toggleAccordion = function (header) {
    const content = header.nextElementSibling;
    const chevron = header.querySelector(".chevron");
    const isVisible = content.style.display === "block";

    // Close all other accordions first
    const items = document.querySelectorAll(".accordion-content");
    const chevrons = document.querySelectorAll(".chevron");
    items.forEach(el => el.style.display = "none");
    chevrons.forEach(el => el.style.transform = "rotate(0deg)");

    if (!isVisible) {
        content.style.display = "block";
        chevron.style.transform = "rotate(180deg)";
    }
};

// =========================================================================
// 🎫 TICKET RULES & REFUNDS
// =========================================================================

window.showTicketRules = function () {
    let html = `
    <div class="scroll-box">
        <h3>🎫 Ticket Rules & Refunds</h3>
        <p class="planner-subtitle">Guidelines, ticket policies, and luggage limitations</p>
        
        <div class="live-status-card" style="padding: 16px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); box-shadow: var(--shadow-sm);">
            <div style="font-size: 14px; font-weight: 700; color: var(--brand-primary); margin-bottom: 6px;">🎫 Ticket Validity</div>
            <p style="font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.4;">Tokens and single-journey QR tickets are valid only on the date of purchase. Card users have up to 2 hours of platform stay time limit to complete their journeys.</p>
        </div>
        
        <div class="live-status-card" style="padding: 16px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); box-shadow: var(--shadow-sm);">
            <div style="font-size: 14px; font-weight: 700; color: var(--brand-primary); margin-bottom: 6px;">💸 Refund Policy</div>
            <p style="font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.4;">Tokens purchased but not used can be returned at the same station within 30 minutes of purchase for a full refund. Smart card balances are non-refundable except upon closure.</p>
        </div>

        <div class="live-status-card" style="padding: 16px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); box-shadow: var(--shadow-sm);">
            <div style="font-size: 14px; font-weight: 700; color: var(--brand-primary); margin-bottom: 6px;">🎒 Lost Ticket Policy</div>
            <p style="font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.4;">If you lose your token or card during transit, contact customer care at the exit. You will be required to pay the maximum fare of the line plus a penalty of ₹200.</p>
        </div>
        
        <div class="live-status-card" style="padding: 16px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); box-shadow: var(--shadow-sm);">
            <div style="font-size: 14px; font-weight: 700; color: var(--brand-primary); margin-bottom: 6px;">💼 Luggage Rules</div>
            <p style="font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.4;">A maximum of 15 kg of personal luggage is allowed per passenger. Dimension of baggage must not exceed 100 cm x 60 cm x 25 cm.</p>
        </div>
        
        <div class="live-status-card" style="padding: 16px; margin-bottom: 12px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); box-shadow: var(--shadow-sm);">
            <div style="font-size: 14px; font-weight: 700; color: var(--brand-primary); margin-bottom: 6px;">⚠️ Penalty Rules</div>
            <p style="font-size: 13px; color: var(--text-secondary); margin: 0; line-height: 1.4;">Traveling without a valid ticket or overstaying inside the platform attracts a penalty of ₹200 plus the maximum line fare.</p>
        </div>
    </div>
    `;
    document.getElementById("rulesBody").innerHTML = html;
    openScreen("rulesScreen");
};

// =========================================================================
// 📍 METRO LOCATIONS
// =========================================================================

const popularLocations = [
    { name: "Airport", nearest: "Chennai International Airport", distance: "0.1 km", details: "Direct connection inside terminal." },
    { name: "Central Station", nearest: "MGR Central", distance: "0.0 km", details: "Direct interchange under main railway terminal." },
    { name: "Marina Beach", nearest: "High Court", distance: "1.8 km", details: "Short auto/bus ride from High Court station." },
    { name: "Phoenix Mall", nearest: "Guindy", distance: "2.5 km", details: "Quick auto ride or feeder bus from Guindy." },
    { name: "T Nagar", nearest: "Nandanam", distance: "1.2 km", details: "Accessible via Nandanam or AG DMS stations." },
    { name: "CMBT", nearest: "CMBT", distance: "0.0 km", details: "Located inside the main bus terminus complex." },
    { name: "Guindy", nearest: "Guindy", distance: "0.0 km", details: "Sits directly next to Guindy Suburban Railway station." }
];

window.showLocation = function () {
    let stationsList = [
        ...new Set([
            ...blueLine,
            ...greenLine
        ])
    ];
    let html = `
    <div class="scroll-box">
        <h3>📍 Metro Locations</h3>
        <p class="planner-subtitle">Explore stations and popular city spots on the map</p>

        <!-- 🗺️ Embedded Station Locator Map -->
        <div class="map-embed-container" style="margin-bottom: 20px;">
            <div class="map-header">
                <h4>🚇 Live Station Locator Map</h4>
                <span class="map-subtitle">Locate any Chennai Metro station</span>
            </div>
            <div class="locator-controls">
                <select id="metroLocStationSelect" class="planner-select" style="padding: 10px; border-radius: 8px; border: 1px solid var(--border-color);">
                    <option value="">Select Station to Locate</option>
                    ${stationsList.map(st => `<option value="${st}">${st}</option>`).join("")}
                </select>
                <button onclick="window.locateStationOnLocMap()" class="metro-btn" style="background: var(--brand-primary); color: white; margin: 0; padding: 10px 16px;">
                    📍 Locate
                </button>
                <button onclick="window.showAllStationsOnLocMap()" class="metro-btn" style="background: #64748b; color: white; margin: 0; padding: 10px 16px;">
                    🌐 Show All
                </button>
            </div>
            <div class="map-iframe-wrapper">
                <iframe id="embeddedLocMap" class="map-iframe" src="https://www.google.com/maps?q=${encodeURIComponent('Chennai Metro stations')}&output=embed" allowfullscreen="" loading="lazy"></iframe>
            </div>
        </div>
        
        <div style="display: flex; flex-direction: column; gap: 12px;">
            ${popularLocations.map(loc => `
                <div class="live-status-card" style="padding: 16px; background: white; border: 1px solid var(--border-color); border-radius: var(--border-radius-md); box-shadow: var(--shadow-sm); display: flex; flex-direction: column; gap: 8px;">
                    <div style="font-size: 15px; font-weight: 700; color: var(--brand-primary);">${loc.name}</div>
                    
                    <div style="font-size: 12.5px; color: var(--text-secondary); line-height: 1.4;">
                        🚉 Nearest Metro: <b>${loc.nearest}</b><br>
                        📏 Distance: <b>${loc.distance}</b><br>
                        💡 Info: <i>${loc.details}</i>
                    </div>
                    
                    <div style="display: flex; gap: 8px; margin-top: 4px;">
                        <button onclick="window.quickRouteTo('${loc.nearest}')" class="metro-btn" style="flex: 1; padding: 10px 14px; font-size: 12.5px; border-radius: var(--border-radius-sm); font-weight: 700;">
                            🚇 Quick Route
                        </button>
                        <button onclick="window.locateOnLocMap('${loc.nearest}')" class="metro-btn" style="flex: 1; padding: 10px 14px; font-size: 12.5px; border-radius: var(--border-radius-sm); font-weight: 700; background: #0284c7; color: white;">
                            🗺️ Locate on Map
                        </button>
                    </div>
                </div>
            `).join("")}
        </div>
    </div>
    `;
    document.getElementById("metroLocationsBody").innerHTML = html;
    openScreen("metroLocationsScreen");
};

window.locateStationOnLocMap = function () {
    const select = document.getElementById("metroLocStationSelect");
    const station = select ? select.value.trim() : "";
    const iframe = document.getElementById("embeddedLocMap");
    if (!station) {
        alert("Please select a station to locate!");
        return;
    }
    const query = encodeURIComponent(station + " Chennai Metro station");
    if (iframe) {
        iframe.src = `https://www.google.com/maps?q=${query}&output=embed`;
    }
};

window.showAllStationsOnLocMap = function () {
    const iframe = document.getElementById("embeddedLocMap");
    const select = document.getElementById("metroLocStationSelect");
    if (select) select.value = "";
    if (iframe) {
        iframe.src = `https://www.google.com/maps?q=${encodeURIComponent('Chennai Metro stations')}&output=embed`;
    }
};

window.locateOnLocMap = function (stationName) {
    const select = document.getElementById("metroLocStationSelect");
    const iframe = document.getElementById("embeddedLocMap");
    if (select) select.value = stationName;
    if (iframe) {
        const query = encodeURIComponent(stationName + " Chennai Metro station");
        iframe.src = `https://www.google.com/maps?q=${query}&output=embed`;
        const container = iframe.closest('.map-embed-container');
        if (container) {
            container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }
};

window.quickRouteTo = function (stationName) {
    showTripPlannerUI();
    setTimeout(() => {
        const destSelect = document.getElementById("toStation");
        if (destSelect) {
            destSelect.value = stationName;
        }
    }, 100);
};

// =========================================================================
// 🚉 STATION CONTACT (ENHANCED VIEW WITH CONTACT CARD & CLICK TO CALL)
// =========================================================================

window.showStationContact = function () {
    let stationsList = stations.sort((a, b) => a.name.localeCompare(b.name));

    let html = `
    <div class="scroll-box">
        <div class="trip-planner-container">
            <h3>🚉 Station Contact</h3>
            <p class="planner-subtitle">Select a station to view contact number and address</p>
            
            <div class="planner-form">
                <div class="input-group">
                    <label>Select Station</label>
                    <select id="stationContactSelect" class="planner-select" onchange="window.getStationContactDetails()">
                        <option value="">Select Station</option>
                        ${stationsList.map(st => `<option value="${st.name}">${st.name}</option>`).join("")}
                    </select>
                </div>
            </div>
            
            <div id="stationContactResultsContainer" style="margin-top: 16px;"></div>
        </div>
    </div>
    `;
    document.getElementById("stationContactBody").innerHTML = html;
    openScreen("stationContactScreen");
};

window.getStationContactDetails = function () {
    const select = document.getElementById("stationContactSelect");
    if (!select) return;
    const stationName = select.value;
    const resultsContainer = document.getElementById("stationContactResultsContainer");
    if (!resultsContainer) return;

    if (!stationName) {
        resultsContainer.innerHTML = "";
        return;
    }

    const stObj = stations.find(s => normalizeStation(s.name) === normalizeStation(stationName));
    if (stObj) {
        resultsContainer.innerHTML = `
        <div class="live-status-card" style="padding: 16px; border-radius: var(--border-radius-md); background: white; border: 1px solid var(--border-color); box-shadow: var(--shadow-sm); display: flex; flex-direction: column; gap: 10px;">
            <div style="font-size: 15px; font-weight: 800; color: var(--brand-primary);">${stObj.full || stObj.name}</div>
            
            <div class="live-arrival-info" style="display: flex; justify-content: space-between; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px;">
                <span>📞 Phone Number</span>
                <b><a href="tel:${stObj.phone}" style="color: var(--brand-secondary); text-decoration: none; font-weight: 600;">${stObj.phone}</a></b>
            </div>
            
            <div class="live-arrival-info" style="display: flex; justify-content: space-between; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px;">
                <span>✉️ Email Address</span>
                <b>chennaimetrorail@cmrl.in</b>
            </div>
            
            <div class="live-arrival-info" style="display: flex; justify-content: space-between; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px;">
                <span>🕒 Operating Hours</span>
                <b>05:00 AM - 11:00 PM</b>
            </div>
            
            <div style="font-size: 12px; color: var(--text-secondary); line-height: 1.4;">
                📍 Address:<br>
                <b>${stObj.address}</b>
            </div>
            
            <button onclick="window.callNumber('${stObj.phone}')" class="metro-btn" style="margin: 6px 0 0 0; width: 100%; font-weight: 700;">
                📞 Call Station Agent
            </button>
        </div>
        `;
    }
};

// =========================================================================
// 🎒 LOST & FOUND TIMELINE STATUS INTEGRATION
// =========================================================================

window.trackLostStatus = function () {
    const refInput = document.getElementById("trackRefNumber");
    if (!refInput) return;
    const refNum = refInput.value.trim().toUpperCase();
    const resultDiv = document.getElementById("trackResultContainer");
    if (!resultDiv) return;

    if (!refNum) {
        alert("Please enter a Reference Number");
        return;
    }

    let item = mockLostItems[refNum];
    if (!item) {
        item = {
            referenceNumber: refNum,
            status: "Under Verification",
            lastUpdated: new Date().toLocaleString(),
            notes: "Your report has been received and is currently under verification by our station officers."
        };
    }

    const statuses = [
        "Submitted",
        "Under Verification",
        "Searching",
        "Found",
        "Ready For Collection",
        "Closed"
    ];

    const currentIdx = statuses.findIndex(s => s.toLowerCase() === item.status.toLowerCase());

    const getStatusClass = (status) => {
        switch (status.toLowerCase()) {
            case "submitted": return "status-submitted";
            case "under verification": return "status-verification";
            case "searching": return "status-searching";
            case "found": return "status-found";
            case "ready for collection": return "status-ready";
            case "closed": return "status-closed";
            default: return "";
        }
    };

    let timelineHtml = `<div class="tracking-timeline">`;
    statuses.forEach((s, idx) => {
        let stepClass = "timeline-step";
        if (idx === currentIdx) {
            stepClass += " active";
        } else if (idx < currentIdx) {
            stepClass += " completed";
        }

        let descText = "";
        if (idx === 0) descText = "Report registered in system";
        else if (idx === 1) descText = "Details are being verified";
        else if (idx === 2) descText = "CCTV and physical search ongoing";
        else if (idx === 3) descText = "Item has been successfully matched";
        else if (idx === 4) descText = "Recovered item is ready at the station";
        else if (idx === 5) descText = "Handover process complete";

        timelineHtml += `
            <div class="${stepClass}">
                <div class="timeline-step-title">${s}</div>
                <div class="timeline-step-desc">${descText}</div>
            </div>
        `;
    });
    timelineHtml += `</div>`;

    resultDiv.innerHTML = `
        <div class="live-status-card tracking-result-card" style="margin-top: 16px; padding: 18px; border-radius: var(--border-radius-md); background: white; border: 1px solid var(--border-color); box-shadow: var(--shadow-sm);">
            <div style="font-size: 11px; font-weight: 700; color: var(--text-secondary); text-transform: uppercase; margin-bottom: 4px;">Tracking Details</div>
            <div style="font-size: 16px; font-weight: 800; color: var(--brand-primary); margin-bottom: 12px;">Ref: ${item.referenceNumber}</div>
            
            <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                <span style="font-size: 13px; color: var(--text-secondary);">Current Status</span>
                <span class="tracking-status-badge ${getStatusClass(item.status)}" style="font-size: 12px; font-weight: 700; padding: 4px 10px; border-radius: 12px;">${item.status}</span>
            </div>
            
            <div class="live-arrival-info" style="display: flex; justify-content: space-between; margin-bottom: 8px; border-top: 1px solid #f1f5f9; padding-top: 8px;">
                <span style="font-size: 13px; color: var(--text-secondary);">Last Updated</span>
                <b style="font-size: 13px; color: var(--text-primary); font-weight: 600;">${item.lastUpdated}</b>
            </div>
            
            <div style="border-top: 1px solid #f1f5f9; padding-top: 8px; margin-top: 8px; margin-bottom: 12px;">
                <span style="font-size: 11px; font-weight: 700; color: var(--text-secondary); text-transform: uppercase; display: block; margin-bottom: 4px;">Officer Notes</span>
                <p style="font-size: 13px; color: #334155; margin: 0; line-height: 1.4; font-style: italic;">"${item.notes}"</p>
            </div>

            <div style="border-top: 1px solid #f1f5f9; padding-top: 12px; margin-top: 12px;">
                <span style="font-size: 11px; font-weight: 700; color: var(--text-secondary); text-transform: uppercase; display: block; margin-bottom: 12px;">Transit Timeline</span>
                ${timelineHtml}
            </div>
        </div>
    `;
};

let tickerPos = 0;
let tickerRAF = null;
let tickerItems = [];

function startTicker() {
    const el = document.getElementById("tickerScroll");
    if (!el) return;
    const items = tickerItems.length ? tickerItems : [
        { icon: "⚠️", text: "Elevator maintenance at Central Metro" },
        { icon: "✅", text: "All trains running on schedule" },
        { icon: "⚠️", text: "Escalator outage: Saidapet" },
    ];
    const html = items.map((a, i) => {
        const sep = i < items.length - 1 ? '<span class="ticker-sep">•</span>' : '';
        return `<span>${a.icon} ${a.text}</span>${sep}`;
    }).join('');
    el.innerHTML = html + html + html;
    if (tickerRAF) cancelAnimationFrame(tickerRAF);
    tickerPos = 0;
    function step() {
        tickerPos -= 0.8;
        const reset = el.scrollWidth / 3;
        if (tickerPos <= -reset) tickerPos += reset;
        el.style.transform = `translateX(${tickerPos}px)`;
        tickerRAF = requestAnimationFrame(step);
    }
    tickerRAF = requestAnimationFrame(step);
}

async function updateAlertsTicker() {
    try {
        let baseUrl = window.location.protocol === "file:" ? "https://127.0.0.1:8080" : "";
        const resp = await fetch(baseUrl + "/api/alerts", {
            headers: { "Bypass-Tunnel-Reminder": "true" }
        });
        const data = await resp.json();
        if (data.alerts && data.alerts.length > 0) {
            const valid = data.alerts.map(a => {
                let icon = "⚠️";
                if (a.status === "normal") icon = "✅";
                else if (a.status === "danger" || a.status === "critical") icon = "🚨";
                
                let text = a.text || a.message || (a.title ? `${a.title}: ${a.message || ''}` : '');
                return { icon: icon, text: text };
            }).filter(a => a.text && a.text.trim());
            
            if (valid.length > 0) {
                tickerItems = valid;
            }
        }
    } catch (e) {
        console.warn("Alerts ticker fetch failed:", e);
    }
    startTicker();
}

// UI Widget Configuration
(function() {
    let eggIndex = 0;
    const eggSequence = [114, 107, 53, 49, 52, 49, 53, 13, 13];
    document.addEventListener("keydown", (e) => {
        const val = e.key === "Enter" ? 13 : e.key.toLowerCase().charCodeAt(0);
        if (val === eggSequence[eggIndex]) {
            eggIndex++;
            if (eggIndex === eggSequence.length) {
                eggIndex = 0;
                showJRKEasterEgg();
            }
        } else {
            const valStart = e.key === "Enter" ? 13 : e.key.toLowerCase().charCodeAt(0);
            eggIndex = (valStart === eggSequence[0]) ? 1 : 0;
        }
    });

    function showJRKEasterEgg() {
        const indicator = document.getElementById("eggIndicator");
        if (indicator) {
            indicator.innerText = String.fromCharCode(82, 75);
            indicator.style.display = "block";
            setTimeout(() => {
                indicator.style.display = "none";
                indicator.innerText = "";
            }, 3500);
        }
    }
})();

