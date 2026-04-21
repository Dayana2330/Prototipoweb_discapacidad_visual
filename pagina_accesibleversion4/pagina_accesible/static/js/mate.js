// --- Variables Globales de Estado y Control ---
const synth = window.speechSynthesis;
let currentUtterance = null;
let speechRate = 0.9; 
let speechVolume = 1.0; 
let accessibilityStarted = false; 
let recognitionInstance = null;
let recognitionActive = false; 

// ESTADO CRÍTICO Y OBJETO DE VIDEO NATIVO
let isVideoPlaying = false; 
let videoPlayer = null; // Referencia al elemento <video>
const PLAYER_CONTAINER_ID = 'video-player-accessible'; // ID del elemento <video>

// DEFINICIÓN REQUERIDA: Simulación del objeto 'audioDescription'
const audioDescription = {
    pause: () => {
        if (synth.speaking) {
            synth.cancel();
            console.log("Audio-descripción pausada (synth.cancel).");
        }
    }
};

const screenDescriptionText = "Delante de usted hay un video sobre números; para reproducirse, es necesario que diga el comando reproducir video. En la parte inferior hay siete botones más: el primero es para volver al menú; el segundo, para ir a la pantalla de registro; el tercero, para que la reproducción de la voz sea más lenta; el cuarto, para que la voz vuelva a la normalidad; el quinto, para poner la audiodescripción más rápida. También hay dos botones para bajar o subir el volumen de la audiodescripción, los cuales pueden ser activados por medio de comandos de voz";
const screenComandoText="Si quieres usar tu voz para dar órdenes, di: reproducir video para ver un video, ir a registro para ir a la página de registro, velocidad lenta, velocidad rápida o velocidad normal para cambiar cómo habla; subir volumen o bajar volumen para ajustar el sonido; describir pantalla para saber qué hay; di comandos de voz para conocer los comandos; y si quieres volver al inicio, di volver al menú ";

// --- Funciones de Síntesis de Voz (Text-to-Speech) [AJUSTADA] ---
// ------------------------------------------------------------------

/**
 * Lee un texto usando la API de Síntesis de Voz y maneja el estado del micrófono.
 */
function speak(text) {

    if (synth.speaking) {
        // Limpia el manejador onend antes de cancelar para evitar reinicios accidentales del micrófono.
        if (currentUtterance && currentUtterance.onend) {
            currentUtterance.onend = null; 
        }
        synth.cancel(); // Detiene cualquier habla actual
    }
    
    // 1. Detener el reconocimiento mientras hablamos (siempre)
    stopVoiceRecognition(); 

    if (text) {
        currentUtterance = new SpeechSynthesisUtterance(text);
        currentUtterance.lang = 'es-ES';
        currentUtterance.rate = speechRate;
        currentUtterance.volume = speechVolume;
        
        // 2. Reiniciar el reconocimiento SOLO si el mensaje termina Y el video NO está reproduciéndose
        currentUtterance.onend = () => {
            // Se garantiza que el micrófono se reinicia SOLO si no hay video activo.
            if (accessibilityStarted && !isVideoPlaying) { 
                startVoiceRecognition(); 
            } else if (accessibilityStarted && isVideoPlaying) {
                // Micrófono retenido (apagado) porque el video está en reproducción.
                console.log("Micrófono retenido (apagado) porque el video está en reproducción.");
            }
        };

        synth.speak(currentUtterance);
    }
}

// ------------------------------------------------------------------
// --- Lógica del Controlador de Navegación por Teclado (Flechas) ---
// ------------------------------------------------------------------

/**
 * Obtiene todos los elementos que pueden ser enfocados o descritos.
 */
function getFocusableElements() {
    // Incluye el nuevo elemento <video>
    return Array.from(document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"]), [data-description], [aria-label], #' + PLAYER_CONTAINER_ID))
             .filter(el => !el.disabled && el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
}

/**
 * Mueve el foco al siguiente/anterior elemento de la lista.
 */
function navigateFocus(direction) {
    const focusableElements = getFocusableElements();
    if (focusableElements.length === 0) return;

    const currentElement = document.activeElement;
    let currentIndex = focusableElements.findIndex(el => el === currentElement);

    let newIndex;
    if (direction === 'next') {
        newIndex = (currentIndex + 1) % focusableElements.length;
    } else if (direction === 'prev') {
        newIndex = (currentIndex - 1 + focusableElements.length) % focusableElements.length;
    } else {
        return;
    }
    
    if (currentIndex === -1) {
        newIndex = 0; 
    }

    focusableElements[newIndex].focus();
}

// ------------------------------------------------------------------
// --- LÓGICA DE INICIO (Activación por Espacio o Primer TAB) ---
// ------------------------------------------------------------------

/**
 * Función central para iniciar la audiodescripción y el reconocimiento de voz.
 */
function startAccessibility() {
    if (accessibilityStarted) {
        audioDescription.pause();
    }
    
    // Obtiene el texto de bienvenida (WCAG: Título de página/sección)
    const mainHeading = document.querySelector('h1[aria-label]');
    const welcomeTextBase = mainHeading 
                        ? mainHeading.getAttribute('aria-label') || 'Bienvenido.'
                        : 'Bienvenido.';
    
    const fullWelcomeText = welcomeTextBase + ' Este es el modulo de matematicas. A continuacion, encontraras un video educativo y luego los controles de accesibilidad. Usa la tecla Tab para navegar. ';

    speak(fullWelcomeText); 
    
    accessibilityStarted = true;
    console.log("Audiodescripción de bienvenida iniciada. Reconocimiento de voz en espera.");
}

// ------------------------------------------------------------------
// --- Lógica de Control de Video con Tecla Enter (AJUSTADO) ---
// ------------------------------------------------------------------

function controlVideoPlayback() {
    // 1. Obtener la referencia al elemento <video>
    if (!videoPlayer) {
        videoPlayer = document.getElementById(PLAYER_CONTAINER_ID);
        if (!videoPlayer) {
            speak("Error: No se encontró el reproductor de video. Revise el ID en HTML.");
            return;
        }
    }

    let message = "";
    
    // 2. Usar las propiedades nativas del elemento <video>
    if (videoPlayer.paused || videoPlayer.ended) {
        // CRÍTICO: Usamos .catch() para manejar el error de la política de reproducción automática
        videoPlayer.play()
            .then(() => {
                message = "Micrófono apagado";
                // Sincronizar estado y desactivar reconocimiento
                isVideoPlaying = true;
                stopVoiceRecognition(); 
                speak(message);
            })
            .catch(error => {
                console.error("Error al intentar reproducir el video (Autoplay Policy):", error);
                message = "El navegador bloqueó la reproducción automática. Por favor, intenta hacer clic en el botón de reproducir del video o presiona Enter otra vez.";
                isVideoPlaying = false; 
                // CRÍTICO: Solo iniciar el reconocimiento si el TTS no está activo después del error
                if (accessibilityStarted && !synth.speaking) startVoiceRecognition();
                speak(message);
            });
        
    } else {
        videoPlayer.pause();
        message = "Video pausado. Micrófono activado, presiona Enter o di reproducir video.";
        // Sincronizar estado y (Re)activar reconocimiento
        isVideoPlaying = false;
        // Solo iniciar si no estamos hablando ya (la función speak lo manejará, pero es una buena práctica de guardia)
        if (accessibilityStarted && !synth.speaking) {
            startVoiceRecognition();
        }
        speak(message);
    }
}

// ------------------------------------------------------------------
// --- Evento principal para capturar Teclas ---
// ------------------------------------------------------------------
document.addEventListener('keydown', (event) => {
    // 1. Verifica si el foco está en un campo de texto para no interferir
    const isTyping = event.target.matches('input, textarea, [contenteditable="true"]');
    if (isTyping) return;

    // 2. Lógica de activación de accesibilidad con TAB
    if (event.key === 'Tab' && !accessibilityStarted) {
        startAccessibility();
        console.log("Accesibilidad iniciada al presionar Tab por primera vez.");
        return; 
    }
    
    // 3. Lógica de navegación por flechas (Solo si la accesibilidad ya inició)
    if (accessibilityStarted) {
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            event.preventDefault(); 
            navigateFocus('next');
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            event.preventDefault(); 
            navigateFocus('prev');
        } 
    }
    
    // 4. Lógica de Enter para Video (Apunta al elemento <video>)
    if (event.key === 'Enter') {
        const videoElement = document.getElementById(PLAYER_CONTAINER_ID);
        // Verifica si el elemento <video> tiene el foco
        if (document.activeElement === videoElement) {
            event.preventDefault(); 
            controlVideoPlayback(); // Usa la función de control de <video> nativo
        } else {
            // Permite que Enter funcione normalmente en otros enlaces o botones
            return; 
        }
    }
    
    // 5. LÓGICA DOBLE FUNCIÓN DE ESPACIO (Iniciar/Detener/Repetir Bienvenida)
    if (event.key === ' ') {
        event.preventDefault(); // Evita que la página se desplace
        
        if (!accessibilityStarted) {
            // Caso 1: La accesibilidad NO ha iniciado -> Iniciar bienvenida
            startAccessibility();
            console.log("Accesibilidad iniciada y bienvenida activada por Espacio.");

        } else if (synth.speaking) {
            // Caso 2: El sistema está hablando -> Detener audio y activar micrófono
            
            // 1. Cancelar el manejador onend
            if (currentUtterance && currentUtterance.onend) {
                currentUtterance.onend = null; 
            }
            // 2. Detener el habla inmediatamente
            synth.cancel();
            
            // 3. Forzar el reinicio del reconocimiento si el video NO está reproduciéndose Y el TTS se detuvo.
            if (!recognitionActive && !isVideoPlaying) { 
                startVoiceRecognition(); 
                console.log("Audiodescripción detenida por Espacio. Reconocimiento de voz reiniciado.");
            } else if (isVideoPlaying) {
                 console.log("Audio detenido, pero el micrófono permanece apagado porque el video está activo.");
            }
            
        } else {
            // Caso 3: Accesibilidad iniciada pero no hablando (micrófono probablemente activo) 
            // -> Repetir bienvenida
            startAccessibility();
            console.log("Bienvenida repetida por Espacio.");
        }
    }
});


// ------------------------------------------------------------------
// --- Inicialización y Sincronización de Eventos [AJUSTADO] ---
// ------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
    document.body.focus();
    
    // 1. Inicializar la referencia al elemento de video al cargar
    videoPlayer = document.getElementById(PLAYER_CONTAINER_ID);
    accessibilityStarted = true;
    startVoiceRecognition();
    
    if (videoPlayer) {
        // Sincronizar el estado isVideoPlaying con el estado inicial del video
        isVideoPlaying = !videoPlayer.paused;
        
        // Listener para eventos de reproducción nativos
        videoPlayer.addEventListener('play', () => {
            isVideoPlaying = true;
            // Detenemos el reconocimiento
            stopVoiceRecognition(); 
            console.log("Evento 'play' nativo: Micrófono desactivado.");
        });
        
        videoPlayer.addEventListener('pause', () => {
            isVideoPlaying = false;
            // Reactivamos el reconocimiento solo si la accesibilidad está iniciada y el sistema NO está hablando (CRÍTICO)
            if (accessibilityStarted && !synth.speaking) {
                startVoiceRecognition();
            }
            console.log("Evento 'pause' nativo: Micrófono reactivado.");
        });

        // Asegurarse de que el micrófono se reactive al finalizar el video.
        videoPlayer.addEventListener('ended', () => {
            isVideoPlaying = false;
            if (accessibilityStarted && !synth.speaking) {
                startVoiceRecognition();
            }
            console.log("Evento 'ended' nativo: Micrófono reactivado.");
        });
    }
    
    console.log("Presione la barra espaciadora o Tab para iniciar la audiodescripción.");
});


// --- Descripción al Pasar el Mouse y Al Enfocar ---
document.querySelectorAll('a, button, [data-description], [aria-label], #' + PLAYER_CONTAINER_ID).forEach(element => {
    let timeoutId;
    
    const describeElement = (el) => {
        let description = el.getAttribute('data-description') || 
                              el.getAttribute('aria-label') || 
                              el.innerText || 
                              el.tagName;
        
        // Lógica de Foco en Video 
        if (el.id === PLAYER_CONTAINER_ID) {
            description = "Aquí se encuentra el video educativo.  para reproducirlo utliza el comando reproducir video ";
        }
        
        if (description) {
            // Usar 'speak' para que la descripción pause el micrófono.
            speak(description);
        }
    };

    element.addEventListener('mouseover', () => {
        timeoutId = setTimeout(() => {
            describeElement(element);
        }, 500); 
    });

    // Evento Focus - Se activa la descripción si accessibilityStarted es true
    element.addEventListener('focus', () => {
        if (accessibilityStarted) {
            describeElement(element);
        }
    });

    element.addEventListener('mouseout', () => {
        clearTimeout(timeoutId);
    });
});
// Listener explícito para el foco en el contenedor del reproductor
document.getElementById(PLAYER_CONTAINER_ID)?.addEventListener('focus', function() {
    if (accessibilityStarted) {
        speak("Aquí se encuentra el video educativo.para reproducirlo utiliza el comando reproducir video");
    }
});


// --- Botones de Control de Velocidad y Volumen ---
document.querySelectorAll('.control-btn').forEach(button => {
    button.addEventListener('click', () => {
        audioDescription.pause(); // Pausar audio-descripción al hacer clic en cualquier botón.

        const action = button.getAttribute('data-action');
        const value = button.getAttribute('data-value');

        if (action === 'speed') {
            if (value === 'slow') {
                speechRate = 0.7; // Lento
                speak("Velocidad de descripción ajustada a lenta.");
            } else if (value === 'normal') {
                speechRate = 1.0; // Normal
                speak("Velocidad de descripción ajustada a normal.");
            } else if (value === 'fast') {
                speechRate = 1.4; // Rápido
                speak("Velocidad de descripción ajustada a rápida.");
            }
        } else if (action === 'volume') {
            synth.cancel(); 
            
            if (value === 'up') {
                speechVolume = Math.min(1.0, speechVolume + 0.1); 
                speak("Volumen subido.");
            } else if (value === 'down') {
                speechVolume = Math.max(0.0, speechVolume - 0.1); 
                speak("Volumen bajado.");
            }
        }
    });
});


/**
 * Detiene el reconocimiento de voz si está activo.
 */
function stopVoiceRecognition() {
    if (recognitionActive && recognitionInstance) {
        recognitionInstance.stop();
        recognitionActive = false;
        console.log("Reconocimiento de voz detenido.");
    }
}


/**
 * Inicia el reconocimiento de voz.
 */
function startVoiceRecognition() {
    // CRÍTICO WCAG: Guardia para prevenir que el micrófono se active si el sistema está hablando (TTS).
    if (synth.speaking) {
        console.log("Activación del reconocimiento abortada: El sistema está actualmente hablando (TTS).");
        return; 
    }
    
    // CRÍTICO: No iniciar si el reconocimiento ya está activo O si el video está activo
    if (recognitionActive || isVideoPlaying) return;

    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        
        if (!recognitionInstance) {
             recognitionInstance = new SpeechRecognition();
             recognitionInstance.continuous = true; 
             recognitionInstance.interimResults = false; 
        }

        const voiceIndicator = document.getElementById('voice-indicator');
        
        recognitionInstance.onstart = () => {
            recognitionActive = true;
            if (voiceIndicator) voiceIndicator.style.backgroundColor = 'red';
        };

        recognitionInstance.onend = () => {
            recognitionActive = false;
            if (voiceIndicator) voiceIndicator.style.backgroundColor = 'transparent';
            // Auto-reiniciar si la accesibilidad está activa y el video no está reproduciéndose Y el TTS no está activo
            if (accessibilityStarted && !isVideoPlaying && !synth.speaking) {
                // Usamos un timeout pequeño para evitar errores de inicio/fin rápido
                setTimeout(() => {
                    if (!recognitionActive) {
                        startVoiceRecognition();
                    }
                }, 100);
            }
        };

        recognitionInstance.onresult = (event) => {
            const last = event.results.length - 1;
            const command = event.results[last][0].transcript.trim().toLowerCase();
            
            // Detenemos el reconocimiento para dar la respuesta (evitando que el TTS cause interferencia)
            stopVoiceRecognition();
            
            // --- Comando de Instrucciones ---
            if (command.includes('dime las instrucciones') || command.includes('dame las instrucciones')) {
                const instructionsText = "Se puede navegar por medio del mouse moviéndolo y se generará una descripción automática. Otra opción es por medio del teclado, oprimiendo la tecla Tab, que está ubicada en la parte superior izquierda del teclado, bajando dos cuadritos, ahí se encuentra. Si es por comando de voz, puedes decir: 'Abre matemáticas', 'Dime las instrucciones' o 'Descríbeme la pantalla'.";
                speak(instructionsText);
            } 
            
            // --- CRÍTICO: Comando de Reproducir/Pausar Video (Comandos Expandidos) ---
            else if (
                command.includes('reproducir video') || 
                command.includes('pausar video') ||
                command.includes('poner video') ||
                command.includes('detener video') ||
                command.includes('iniciar video')
            ) {
                const videoElement = document.getElementById(PLAYER_CONTAINER_ID);
                if (videoElement) {
                    videoElement.focus(); 
                    controlVideoPlayback(); // Llama a la función de control
                } else {
                    speak('No se encontró el video educativo.');
                }
            }
            // --- Comandos Existentes ---
             else if (command.includes('ir a registro') ) {
                 speak('Abriendo registro.');
                 setTimeout(() => {
                     window.location.href = '/registro'; 
                 }, 1500);
             }else if (command.includes('describir pantalla') || command.includes('descríbeme la pantalla')) {
                      speak(screenDescriptionText);
                  } else if (command.includes('comandos de voz') || command.includes('comandos')) {
                      speak(screenComandoText);
                  } 
            else if (command.includes('volver al menu') || command.includes('ir al menu')) {
                speak('Volviendo al menu principal.');
                setTimeout(() => {
                    window.location.href = '/index'; 
                }, 1500);
            } else if (command.includes('subir volumen')) {
                document.querySelector('[data-action="volume"][data-value="up"]').click();
            } else if (command.includes('bajar volumen')) {
                document.querySelector('[data-action="volume"][data-value="down"]').click();
            } else if (command.includes('velocidad lenta')) {
                document.querySelector('[data-action="speed"][data-value="slow"]').click();
            } else if (command.includes('velocidad normal')) {
                document.querySelector('[data-action="speed"][data-value="normal"]').click();
            } else if (command.includes('velocidad rápida') || command.includes('velocidad rapida')) {
                document.querySelector('[data-action="speed"][data-value="fast"]').click();
            } else if (command.includes('menú principal') || command.includes('volver')) {
                speak('Volviendo al menú principal.');
                setTimeout(() => {
                    window.location.href = '/'; 
                }, 1500);
            } 
            else {
                speak('El comando de voz no es reconocido. Intenta de nuevo. Por ejemplo, puedes decir "reproducir video" o "Dime las instrucciones".');
            }
        };

        recognitionInstance.onerror = (event) => {
            console.error('Error en el reconocimiento de voz:', event.error);
            
            // ✅ CORRECCIÓN CRÍTICA: Bloquea el reinicio del micrófono si la audiodescripción está hablando.
            if (synth.speaking) {
                console.log("Error de reconocimiento ignorado: El sistema está hablando.");
                return; 
            }
            // Si hay un error, el micrófono se detiene, por lo que intentamos reiniciarlo
            if (accessibilityStarted && !isVideoPlaying) { // Solo reinicia si el video no está activo
                 recognitionActive = false; 
                 stopVoiceRecognition();
                 startVoiceRecognition();
            }
        };

        recognitionInstance.start();

    } else {
        alert('Tu navegador no soporta la API de reconocimiento de voz.');
        const voiceIndicator = document.getElementById('voice-indicator');
        if (voiceIndicator) voiceIndicator.remove();
    }
}