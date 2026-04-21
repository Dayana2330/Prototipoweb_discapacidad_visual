
const synth = window.speechSynthesis;
let currentUtterance = null;
let speechRate = 0.9; 
let speechVolume = 1.0; 
let accessibilityStarted = false; 
let voiceRecognitionStarted = false; // Bandera de estado de voz
let recognition = null; // Para almacenar la instancia de reconocimiento y permitir el control externo.

// ==================================================================
// --- VARIABLES DE TEXTO PARA COMANDOS DE VOZ ---
// ==================================================================

/**
 * Texto para el comando "describir pantalla".
 */
const screenDescriptionText = "Imagina que esta pantalla es una tarjeta de bienvenida para empezar un juego o una actividad divertida. En la parte de arriba, te pide que llenes dos espacios en blanco como si fuera una tareíta fácil: en el primer espacio, debes escribir tu nombre (el nombre del niño o niña) y en el segundo, debes escribir el número importante de tu papá, mamá o el adulto que te está ayudando. Una vez que has escrito, tienes tres botones verdes grandes para elegir qué quieres hacer: el primer botón dice Guardar e Iniciar Evaluación (¡que es como decir empezar el juego!), el segundo dice Ver Mi Historial (para mirar las cosas que hiciste en días anteriores), y el último botón dice Volver (que es para retroceder si te equivocaste de lugar).";

/**
 * Texto para el comando "dime las instrucciones".
 */
const instructionCommandText = "Se puede navegar por medio del mouse moviéndolo y se generará una descripción automática. Otra opción es por medio del teclado, oprimiendo la tecla Tab, que está ubicada en la parte superior izquierda del teclado, bajando dos cuadritos, ahí se encuentra. Si es por comando de voz, puedes decir: 'volver a matematicas', 'Dime las instrucciones' o 'Descríbeme la pantalla'.";


/**
 * Lee un texto usando la API de Síntesis de Voz. Sincroniza TTS y ASR.
 */
function speak(text) {
    // Detener ASR si está activo antes de iniciar TTS
    if (voiceRecognitionStarted && recognition) {
        recognition.stop(); 
        voiceRecognitionStarted = false;
    }
    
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
        
        // Asigna el callback onend para reiniciar el micrófono
        currentUtterance.onend = () => {
            restartVoiceRecognition(); 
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
    return Array.from(document.querySelectorAll('a, button, [data-description], [aria-label], [tabindex]:not([tabindex="-1"])'))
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
    
    return welcomeTextBase + '  a la pantalla de registro Tienes tres formas de navegar por la página.\nPrimera opción: usa el mouse para recorrer la pantalla. Al pasar por cada elemento, escucharás su descripción.\nSegunda opción: navega con el teclado. Presiona la tecla Tab para moverte entre los elementos. Usa las flechas para avanzar o retroceder.\nTercera opción: usa comandos de voz. Por ejemplo, puedes decir: “ir a historial, solo si ya estas registrado ”, volver a menu o ir a matemmaticas.';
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
 * Garantiza que el ASR esté activo si el sistema de accesibilidad está encendido.
 */
function restartVoiceRecognition() {
    if (accessibilityStarted && typeof startVoiceRecognition === 'function') {
        startVoiceRecognition(); 
        console.log("Reconocimiento de voz reiniciado tras la finalización del audio.");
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
    
    // 3. Manejo específico de la tecla TAB (Permite la navegación y activa el mensaje de bienvenida)
    else if (event.key === 'Tab') {
        // PERMITE el comportamiento predeterminado (mover el foco al siguiente elemento)
        startAccessibility();
        return;
    }

    // 4. Lógica de activación/repetición de la bienvenida y pausa/reinicio del micrófono (Space y Control)
    const isWelcomeTrigger = event.key === ' ' || event.key === 'Control';

    if (isWelcomeTrigger) {
        event.preventDefault(); // Previene el desplazamiento (Space) y otros conflictos (Control)
        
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
// --- Lógica de la Vista y Funcionalidad Existente ---
// ------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
    document.body.focus();
    
    // Activación automática del micrófono al cargar la página.
    accessibilityStarted = true;
    startVoiceRecognition();
    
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
document.querySelectorAll('a, button, [data-description], [aria-label]').forEach(element => {
    let timeoutId;
    
    const describeElement = (el) => {
        const description = el.getAttribute('data-description') || 
                                     el.getAttribute('aria-label') || 
                                     el.innerText || 
                                     el.tagName;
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




// ------------------------------------------------------------------
// --- Comandos de Voz (Web Speech Recognition API) ---
// ------------------------------------------------------------------
/**
 * Inicializa (o reinicia) el reconocimiento de voz.
 */
function startVoiceRecognition() {
    // Si ya está activo, detenemos primero para reiniciar.
    if (voiceRecognitionStarted && recognition) {
        recognition.stop();
        voiceRecognitionStarted = false;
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
                
                // El reinicio es manejado por el onend de TTS
            };

            recognition.onresult = (event) => {
                const last = event.results.length - 1;
                const command = event.results[last][0].transcript.trim().toLowerCase();
                
                if (command.includes('matemáticas') || command.includes('matematica')) {
                    synth.cancel(); 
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
                } else if (command.includes('ir a historial') || command.includes('historial')) {
                    synth.cancel(); 
                    speak('Abriendo historial .');
                    setTimeout(() => {
                        window.location.href = '/historial'; 
                    }, 1500);
                } 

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
                    synth.cancel(); 
                    speak('Volviendo al menú principal.');
                    setTimeout(() => {
                        window.location.href = '/'; 
                    }, 1500);
                } 
                else {
                    speak('El comando de voz no es reconocido. Intenta de nuevo. Por ejemplo,dime las isntrucciones o describeme la  pantalla.');
                }
            };

            recognition.onerror = (event) => {
                console.error('Error en el reconocimiento de voz:', event.error);
                if (event.error === 'not-allowed') {
                    alert("Por favor, permite el acceso al micrófono para usar los comandos de voz.");
                }
                const voiceIndicator = document.getElementById('voice-indicator');
                if (voiceIndicator) voiceIndicator.style.backgroundColor = 'yellow';

                // Si hay un error, el ASR se detiene. Reiniciamos solo si el sistema está activo.
                voiceRecognitionStarted = false; 
                restartVoiceRecognition(); 
            };
        } // Fin de la inicialización (if !recognition)

        // Intentamos iniciar
        recognition.start();
        voiceRecognitionStarted = true;

    } else {
        alert('Tu navegador no soporta la API de reconocimiento de voz.');
        const voiceIndicator = document.getElementById('voice-indicator');
        if (voiceIndicator) voiceIndicator.remove();
    }

}

 document.addEventListener('DOMContentLoaded', function() {
    const nameInput = document.getElementById('user-name-input');
    const docInput = document.getElementById('doc-id-input');
    const registrationForm = document.getElementById('user-registration-form');

    // Elementos ocultos para sincronización
    const forms = [
        { name: document.getElementById('nombre-eval'), doc: document.getElementById('doc-eval') },
        { name: document.getElementById('nombre-hist'), doc: document.getElementById('doc-hist') }
    ];

    function syncInputs() {
        forms.forEach(form => {
            form.name.value = nameInput.value;
            form.doc.value = docInput.value;
        });
    }

    // --- Lógica para mostrar errores personalizados en la página ---
    const registrationSection = document.querySelector('.module-card');
    
    function displayClientError(message) {
        // Limpiar cualquier error anterior
        let errorContainer = document.getElementById('client-error-container');
        if (!errorContainer) {
            errorContainer = document.createElement('div');
            errorContainer.id = 'client-error-container';
            errorContainer.setAttribute('role', 'alert');
            errorContainer.style.color = 'red'; 
            errorContainer.style.fontWeight = 'bold';
            errorContainer.style.margin = '10px 0';
            // Intentar insertarlo después de la lista de flash messages
            const flashMessagesList = registrationSection.querySelector('ul[role="alert"]');
            if (flashMessagesList) {
                flashMessagesList.after(errorContainer);
            } else {
                // Si no hay flash messages, lo ponemos después del h2
                registrationSection.querySelector('#registration-heading').after(errorContainer);
            }
        }
        errorContainer.innerHTML = `<p>${message}</p>`;
    }
    
    function clearClientErrors() {
        const errorContainer = document.getElementById('client-error-container');
        if (errorContainer) {
            errorContainer.remove();
        }
    }


    // --- LÓGICA DE VALIDACIÓN PERSONALIZADA AL PRESIONAR EL BOTÓN GUARDAR ---
    registrationForm.addEventListener('submit', function(event) {
        clearClientErrors(); // Limpiar errores antes de volver a validar
        
        const nombre = nameInput.value.trim();
        const documento = docInput.value.trim();

        // RegEx para Nombre: Solo letras (incluyendo acentos, ñ) y espacios.
        const nameRegex = /^[A-Za-zñÑáéíóúÁÉÍÓÚ\s]+$/;
        // RegEx para Documento: Solo números (dígitos).
        const docRegex = /^\d+$/; 

        let hasError = false;
        
        // NOTA: La validación 'required' (campos vacíos) la maneja el navegador gracias al HTML.
        // Esta lógica se enfoca en el FORMATO del dato y la LONGITUD.

        // 1. Validar Nombre (solo si no está vacío)
        if (nombre.length > 0 && !nameRegex.test(nombre)) {
            displayClientError('❌ Nombre: debes de poner solo letras. Los números y signos no están permitidos.');
            hasError = true;
            nameInput.focus();
        }

        // ⭐ 2. Validar Documento de Identidad (FORMATO y LONGITUD)
        if (!hasError && documento.length > 0) {
            
            // 2.1. Validar que sea solo numérico (formato)
            if (!docRegex.test(documento)) {
                displayClientError('❌ Documento de Identidad: solo se aceptan números. No se permiten letras ni signos.');
                hasError = true;
                docInput.focus();
            } 
            // 2.2. Validar longitud mínima (mínimo 6)
            else if (documento.length < 6) {
                displayClientError('❌ Documento de Identidad: la identificacion no es valida debe tener minimo 6 dijito');
                hasError = true;
                docInput.focus();
            } 
            // 2.3. Validar longitud máxima (máximo 10)
            else if (documento.length > 10) {
                displayClientError('❌ Documento de Identidad: la documentacion no es valida , debe tener maximo 10 digitos');
                hasError = true;
                docInput.focus();
            }
        }
        // ⭐ FIN DE VALIDACIÓN MODIFICADA

        if (hasError) {
            event.preventDefault(); // Detener el envío si hay errores de formato o longitud
            return false;
        }

        // Si no hay errores, sincronizamos por última vez y permitimos el submit
        syncInputs();
        // El formulario continuará con el envío normal (a url_for('registro'))
    });


    // Sincronizar al cambiar el input
    nameInput.addEventListener('input', syncInputs);
    docInput.addEventListener('input', syncInputs);
    
    // Sincronización inicial (útil para autocompletado del navegador)
    syncInputs();
});
