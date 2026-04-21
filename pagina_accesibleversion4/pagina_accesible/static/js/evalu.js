// ==================================================================
// --- Variables Globales de Estado y Control ---
// ==================================================================
const synth = window.speechSynthesis;
let currentUtterance = null;
let speechRate = 0.9; 
let speechVolume = 1.0; 
let accessibilityStarted = false; 
let voiceRecognitionStarted = false; // Bandera de estado de voz
let recognition = null; // Instancia de reconocimiento de voz

// --- ESTADO Y REFERENCIAS DE VIDEO AÑADIDAS ---
let isVideoPlaying = false; 
let videoPlayer = null; // Referencia al elemento <video>
const PLAYER_CONTAINER_ID = 'video-player-evaluacion'; // ID del elemento <video>

// ==================================================================
// --- VARIABLES DE TEXTO PARA COMANDOS DE VOZ ---
// ==================================================================

/**
 * Texto para el comando "describir pantalla".
 */
const screenDescriptionText = " Frente a ti hay un video que te muestra los pasos para hacer la evaluación; para verlo, solo tienes que decir: Reproducir video. Abajo verás las respuestas que puedes elegir usando tu voz. También hay cinco botones: los primeros tres hacen que la voz hable más despacio, el cuarto la pone normal y el quinto la hace más rápida. Además, hay dos botones para subir o bajar el volumen de la voz, y también puedes activarlos hablando";

/**
 * Texto para el comando "dime las instrucciones".
 */
const instructionCommandText = "Se puede navegar por medio del mouse moviéndolo y se generará una descripción automática. Otra opción es por medio del teclado, oprimiendo la tecla Tab, que está ubicada en la parte superior izquierda del teclado, bajando dos cuadritos, ahí se encuentra. Si es por comando de voz, puedes decir: 'Abre matemáticas', 'Dime las instrucciones' o 'Descríbeme la pantalla'.";


// ==================================================================
// --- Funciones de Síntesis de Voz (TTS) y Sincronización ASR ---
// ==================================================================

/**
 * Lee un texto usando la API de Síntesis de Voz. Sincroniza TTS y ASR.
 */
function speak(text) {
    // 1. Detener ASR si está activo antes de iniciar TTS (Principio: El sistema solo habla o escucha, no ambos)
    stopVoiceRecognition(); 
    
    if (synth.speaking) {
        if (currentUtterance && currentUtterance.onend) {
            currentUtterance.onend = null; 
        }
        synth.cancel(); // Detiene cualquier habla actual
    }

    if (text) {
        currentUtterance = new SpeechSynthesisUtterance(text);
        currentUtterance.lang = 'es-ES';
        currentUtterance.rate = speechRate;
        currentUtterance.volume = speechVolume; 
        
        // 2. Asigna el callback onend para reiniciar el micrófono
        currentUtterance.onend = () => {
            restartVoiceRecognition(); // Esta función verifica si el video está activo
        };

        synth.speak(currentUtterance);
    }
}

// ------------------------------------------------------------------
// --- Lógica de Control de Video AÑADIDA ---
// ------------------------------------------------------------------

/**
 * Función para controlar la reproducción/pausa del elemento <video> por voz o tecla Enter.
 */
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
        // Reproducir
        videoPlayer.play()
            .then(() => {
                message = "Video reproduciéndose. Micrófono apagado.";
                // Sincronizar estado y desactivar reconocimiento
                isVideoPlaying = true;
                stopVoiceRecognition(); 
                speak(message);
            })
            .catch(error => {
                console.error("Error al intentar reproducir el video (Autoplay Policy):", error);
                message = "El navegador bloqueó la reproducción automática. Por favor, intenta hacer clic en el botón de reproducir del video o presiona Enter otra vez.";
                isVideoPlaying = false; 
                if (accessibilityStarted) restartVoiceRecognition();
                speak(message);
            });
        
    } else {
        // Pausar
        videoPlayer.pause();
        message = "Video pausado. Micrófono activado, presiona Enter o di reproducir video.";
        // Sincronizar estado y (Re)activar reconocimiento
        isVideoPlaying = false;
        if (accessibilityStarted) restartVoiceRecognition();
        speak(message);
    }
}


// ------------------------------------------------------------------
// --- Lógica del Controlador de Navegación por Teclado (Flechas) ---
// ------------------------------------------------------------------

/**
 * Obtiene todos los elementos que pueden ser enfocados o descritos.
 * Se añade el elemento de video a la lista de enfocables.
 */
function getFocusableElements() {
    return Array.from(document.querySelectorAll('a, button, [data-description], [aria-label], [tabindex]:not([tabindex="-1"]), #' + PLAYER_CONTAINER_ID))
             .filter(el => el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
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
// --- LÓGICA DE INICIO Y REINICIO ---
// ------------------------------------------------------------------

/**
 * Devuelve el texto de bienvenida y las instrucciones.
 */
function getWelcomeText() {
    const mainHeading = document.getElementById('main-heading');
    const welcomeTextBase = mainHeading 
                        ? mainHeading.getAttribute('aria-label') || 'Bienvenido.'
                        : 'Bienvenido.';
    
    return welcomeTextBase + 'Tienes tres formas de navegar por la página.\nPrimera opción: usa el mouse para recorrer la pantalla. Al pasar por cada elemento, escucharás su descripción.\nSegunda opción: navega con el teclado. Presiona la tecla Tab para moverte entre los elementos. Usa las flechas para avanzar o retroceder.\nTercera opción: usa comandos de voz. Por ejemplo, puedes decir: “Abrir matemáticas”.';
}

/**
 * Reproduce la audiodescripción de la pantalla y las instrucciones.
 */
function describeCurrentScreen() {
    const fullWelcomeText = getWelcomeText();
    speak(fullWelcomeText); // El nuevo speak() pausa ASR y lo reanuda al terminar

    if (accessibilityStarted) {
        console.log("Audiodescripción de la pantalla reproducida.");
    }
}

/**
 * Función central para iniciar la audiodescripción y el reconocimiento de voz.
 * (Punto de entrada principal para la repetición de la bienvenida)
 */
function startAccessibility() {
    if (!accessibilityStarted) {
        // En caso de que se llame antes de DOMContentLoaded, asegura el estado.
        accessibilityStarted = true;
    }
    
    describeCurrentScreen(); 
    console.log("Activando/Repitiendo audiodescripción de bienvenida.");
}

/**
 * Función de control para reiniciar el reconocimiento de voz.
 * Garantiza que el ASR esté activo si el sistema de accesibilidad está encendido Y el video NO está reproduciéndose.
 */
function restartVoiceRecognition() {
    // CRÍTICO: Solo reiniciar si la accesibilidad está activa Y el video NO está reproduciéndose
    if (accessibilityStarted && !isVideoPlaying && typeof startVoiceRecognition === 'function') {
        startVoiceRecognition(); 
        console.log("Reconocimiento de voz reiniciado tras la finalización del audio.");
    } else if (isVideoPlaying) {
        console.log("Reconocimiento de voz no reiniciado: Video en reproducción.");
    }
}

// ------------------------------------------------------------------
// --- Evento principal para capturar las flechas y la activación ---
// ------------------------------------------------------------------
document.addEventListener('keydown', (event) => {
    // 1. Verifica si el foco está en un campo de texto para no interferir
    const isTyping = event.target.matches('input, textarea, [contenteditable="true"]');
    if (isTyping) return;

    // 2. Lógica de navegación por flechas (programmatic focus change)
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault(); 
        navigateFocus('next');
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault(); 
        navigateFocus('prev');
    } 
    
    // 3. Manejo específico de la tecla TAB
    else if (event.key === 'Tab') {
        startAccessibility();
        return;
    }
    
    // 4. Lógica de Enter para Video (Apunta al elemento <video>) AÑADIDA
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

    // 5. Lógica de activación/repetición de la bienvenida y pausa/reinicio del micrófono (Space y Control)
    const isWelcomeTrigger = event.key === ' ' || event.key === 'Control';

    if (isWelcomeTrigger) {
        event.preventDefault(); 
        
        if (event.key === ' ' && synth.speaking) {
            // Caso: Espacio mientras el sistema está hablando (Detener y Reactivar Micrófono)
            if (currentUtterance && currentUtterance.onend) {
                currentUtterance.onend = null; 
            }
            synth.cancel();
            restartVoiceRecognition(); 
            console.log("Audiodescripción detenida por Espacio. Reconocimiento de voz reiniciado.");
        } else {
            // Caso: Repetición (Space/Control)
            startAccessibility(); 
            console.log("Audiodescripción de bienvenida activada/repetida.");
        }
    }
});


// ------------------------------------------------------------------
// --- Inicialización y Sincronización de Eventos AÑADIDA ---
// ------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
    document.body.focus();
    
    // 1. Inicializar la referencia al elemento de video al cargar
    videoPlayer = document.getElementById(PLAYER_CONTAINER_ID);
    
    // 2. Activación automática del sistema y el micrófono al cargar la página.
    accessibilityStarted = true;
    startVoiceRecognition();
    
    if (videoPlayer) {
        // Sincronizar el estado isVideoPlaying con el estado inicial del video
        isVideoPlaying = !videoPlayer.paused;
        
        // Listener para eventos de reproducción nativos (sincronizan ASR)
        videoPlayer.addEventListener('play', () => {
            isVideoPlaying = true;
            stopVoiceRecognition(); 
            console.log("Evento 'play' nativo: Micrófono desactivado.");
        });
        
        videoPlayer.addEventListener('pause', () => {
            isVideoPlaying = false;
            if (accessibilityStarted && !synth.speaking) {
                restartVoiceRecognition();
            }
            console.log("Evento 'pause' nativo: Micrófono reactivado.");
        });

        // Asegurarse de que el micrófono se reactive al finalizar el video.
        videoPlayer.addEventListener('ended', () => {
            isVideoPlaying = false;
            if (accessibilityStarted && !synth.speaking) {
                restartVoiceRecognition();
            }
            console.log("Evento 'ended' nativo: Micrófono reactivado.");
        });
    }
    
    console.log("Sistema de accesibilidad activo. Micrófono iniciado automáticamente. Presione Tab para navegar o Espacio/Control para escuchar la audiodescripción de bienvenida.");
    
    // Pausa de Voz al hacer clic en Matemáticas
    const mathLink = document.querySelector('a[href="/matematicas"]');
    if (mathLink) {
        mathLink.addEventListener('click', () => {
             synth.cancel(); 
             console.log("Voz cancelada antes de la navegación.");
        });
    }
});


// --- Descripción al Pasar el Mouse (Hover/Focus) ---
document.querySelectorAll('a, button, [data-description], [aria-label], #' + PLAYER_CONTAINER_ID).forEach(element => {
    let timeoutId;
    
    const describeElement = (el) => {
        let description = el.getAttribute('data-description') || 
                              el.getAttribute('aria-label') || 
                              el.innerText || 
                              el.tagName;
        
        // Lógica de Foco en Video (Adaptada para el video player)
        if (el.id === PLAYER_CONTAINER_ID) {
            description = "Aquí se encuentra el video educativo. Para reproducirlo utiliza el comando reproducir video o presiona Enter.";
        }
        
        if (description) {
            speak(description);
        }
    };

    element.addEventListener('mouseover', () => {
        if (!accessibilityStarted) {
            startAccessibility(); 
        }
        
        timeoutId = setTimeout(() => {
            describeElement(element); 
        }, 500); 
    });

    element.addEventListener('focus', () => {
        if (!accessibilityStarted) {
            startAccessibility();
        }
        
        describeElement(element);
    });

    element.addEventListener('mouseout', () => {
        clearTimeout(timeoutId);
    });
});

// --- Botones de Control de Velocidad y Volumen MODIFICADO ---
document.querySelectorAll('.control-btn').forEach(button => {
    button.addEventListener('click', () => {
        // Al interactuar con botones, se pausa cualquier audio y se reanuda el ASR.
        synth.cancel(); 
        restartVoiceRecognition(); 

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


// ==================================================================
// --- Funciones de Reconocimiento de Voz (ASR) AÑADIDAS/ADAPTADAS ---
// ==================================================================

/**
 * Detiene el reconocimiento de voz si está activo.
 */
function stopVoiceRecognition() {
    if (voiceRecognitionStarted && recognition) {
        recognition.stop();
        voiceRecognitionStarted = false;
        console.log("Reconocimiento de voz detenido.");
    }
}

/**
 * Inicializa (o reinicia) el reconocimiento de voz.
 */
function startVoiceRecognition() {
    // CRÍTICO: No iniciar si el reconocimiento ya está activo O si el video está activo
    if (voiceRecognitionStarted || isVideoPlaying) {
        console.log(`Activación del reconocimiento abortada: voiceRecognitionStarted=${voiceRecognitionStarted}, isVideoPlaying=${isVideoPlaying}`);
        return;
    }
    
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        
        if (!recognition) {
            recognition = new SpeechRecognition(); 
            recognition.continuous = true; 
            recognition.interimResults = false; 

            recognition.onstart = () => {
                voiceRecognitionStarted = true;
                const voiceIndicator = document.getElementById('voice-indicator');
                if (voiceIndicator) voiceIndicator.style.backgroundColor = 'red';
            };

            recognition.onend = () => {
                voiceRecognitionStarted = false; // Flag reset on end
                const voiceIndicator = document.getElementById('voice-indicator');
                if (voiceIndicator) voiceIndicator.style.backgroundColor = 'transparent';
                
                // Si el ASR se detiene por sí mismo (e.g., timeout o silencio), intentar reiniciar
                if (accessibilityStarted && !isVideoPlaying && !synth.speaking) {
                    setTimeout(restartVoiceRecognition, 100);
                }
            };

            recognition.onresult = (event) => {
                const last = event.results.length - 1;
                const command = event.results[last][0].transcript.trim().toLowerCase();
                
                // Detenemos el reconocimiento para dar la respuesta o ejecutar el comando
                stopVoiceRecognition();
                
                // 1. Intenta procesar el comando como una respuesta numérica (UNO, DOS, TRES)
                const commandHandledAsAnswer = processVoiceCommand(command);

                if (commandHandledAsAnswer) {
                    // Si el comando fue manejado como una respuesta, la función ya ejecutó speak() y click().
                    return; 
                }

                // 2. Si no fue una respuesta numérica, procesa los comandos de control:

                // --- Comandos de Video ---
                if (
                    command.includes('reproducir video') || 
                    command.includes('pausar video') ||
                    command.includes('poner video') ||
                    command.includes('detener video') ||
                    command.includes('iniciar video')
                ) {
                    const videoElement = document.getElementById(PLAYER_CONTAINER_ID);
                    if (videoElement) {
                        videoElement.focus(); 
                        controlVideoPlayback(); 
                    } else {
                        speak('No se encontró el video educativo.');
                    }
                }
                // --- Comandos de Navegación Existentes ---
                else if (command.includes('matemáticas') || command.includes('matematica') || command.includes('abrir matemáticas')) {
                    speak('Abriendo módulo de matemáticas.');
                    setTimeout(() => {
                        window.location.href = '/matematicas'; 
                    }, 1500);
                } 
                
                // Comando Describir Pantalla
                else if (command.includes('describir pantalla') || command.includes('descríbeme la pantalla')) {
                    speak(screenDescriptionText);
                } 
                
                // Comando Dime las Instrucciones
                else if (command.includes('dime las instrucciones')) {
                    speak(instructionCommandText);
                }else if (command.includes('ir a registro') || command.includes('registro')) {
                    speak('Abriendo registro.');
                    setTimeout(() => {
                        window.location.href = '/registro'; 
                    }, 1500);
                } 

                // --- Comandos de Control de Audio ---
                else if (command.includes('subir volumen')) {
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
                    speak('El comando de voz no es reconocido. Intenta de nuevo. Por ejemplo, puedes decir "reproducir video", "matemáticas", "dime las instrucciones" o "descríbeme la pantalla". También puedes decir la respuesta, como "la respuesta es uno".');
                }
            };

            recognition.onerror = (event) => {
                console.error('Error en el reconocimiento de voz:', event.error);
                if (event.error === 'not-allowed') {
                    alert("Por favor, permite el acceso al micrófono para usar los comandos de voz.");
                }
                const voiceIndicator = document.getElementById('voice-indicator');
                if (voiceIndicator) voiceIndicator.style.backgroundColor = 'yellow';

                // Si hay un error, el ASR se detiene. Reiniciamos si el sistema está activo y no hay video.
                voiceRecognitionStarted = false; 
                if (accessibilityStarted && !isVideoPlaying) {
                    restartVoiceRecognition(); 
                }
            };
        } // Fin de la inicialización (if !recognition)

        // Intentamos iniciar el reconocimiento
        recognition.start();
        voiceRecognitionStarted = true;

    } else {
        alert('Tu navegador no soporta la API de reconocimiento de voz.');
        const voiceIndicator = document.getElementById('voice-indicator');
        if (voiceIndicator) voiceIndicator.remove();
    }
}

/**
 * Procesa los comandos de voz para responder a la evaluación y da retroalimentación.
 * @param {string} command - El comando de voz transcrito.
 * @returns {boolean} True si el comando fue manejado como una respuesta, False en caso contrario.
 */
function processVoiceCommand(command) {
    command = command.toLowerCase();
    
    let answerButton = null;
    let selectedAnswer = null;
    let feedbackText = '';
    
    // Suponiendo que la respuesta correcta es 'dos'
    const CORRECT_ANSWER = 'dos';
    
    // Identificar la respuesta del estudiante
    if (command.includes('uno') || command.includes('uno')) {
        selectedAnswer = 'uno';
    } else if (command.includes('dos') || command.includes('dos')) {
        selectedAnswer = 'dos';
    } else if (command.includes('tres') || command.includes('tres')) {
        selectedAnswer = 'tres';
    }
    
    if (selectedAnswer) {
        answerButton = document.querySelector(`button[value="${selectedAnswer}"]`);
        
        if (answerButton) {
            // Dar retroalimentación de voz
            if (selectedAnswer === CORRECT_ANSWER) {
                feedbackText = '¡Es correcto! Felicitaciones, has respondido correctamente.';
            } else {
                // Aquí puedes personalizar el mensaje si la respuesta no es 'dos'
                feedbackText = ` Casi, pero esa no es la respuesta correcta. Por favor, sigue intentando: tienes un intento más.`;
            }

            speak(feedbackText);

            // Simular el clic en el botón para enviar el formulario a Flask
            // El clic debe ocurrir DESPUÉS de que termine el mensaje de voz.
            currentUtterance.onend = () => {
                answerButton.click(); 
                console.log(`Respuesta seleccionada: ${selectedAnswer}. Botón clickeado.`);
                // No reiniciar el reconocimiento aquí, la página navegará.
            };
            
            return true; // Comando manejado como respuesta
        }
    }
    
    return false; // No fue un comando de respuesta numérica
}