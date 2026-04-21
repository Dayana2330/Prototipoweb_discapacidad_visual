from flask import Flask, render_template, redirect, url_for, request, flash, session 
import sqlite3
import os

# Inicialización de la aplicación Flask
app = Flask(__name__)
# ¡IMPORTANTE!: La clave secreta es necesaria para que funcione 'session' y 'flash'
app.secret_key = 'tu_clave_secreta_aqui' 
DATABASE = 'accesibilidad_db.db'

# Constante para la respuesta de la evaluación
RESPUESTA_CORRECTA = "dos" 

# -----------------------------------------------------------------
# --- Funciones de Base de Datos ---
# -----------------------------------------------------------------

def get_db():
    """Establece la conexión a la base de datos."""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    return conn

def guardar_resultado(documento, resultado):
    """Guarda el resultado de la evaluación en la base de datos."""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO evaluaciones (documento_identidad, resultado) VALUES (?, ?)",
            (documento, resultado)
        )
        conn.commit()
        conn.close()
    except sqlite3.Error as e:
        print(f"ERROR SQLITE al guardar resultado: {e}")

def init_db():
    """Crea ambas tablas si no existen."""
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        # Tabla 1: Usuarios Registrados
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS usuarios_registrados (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nombre TEXT NOT NULL,
                documento_identidad TEXT UNIQUE NOT NULL
            );
        ''')
        
        # Tabla 2: Resultados de Evaluación
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS evaluaciones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                documento_identidad TEXT NOT NULL,
                fecha_evaluacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                resultado TEXT NOT NULL, -- 'Excelente', 'Regular', 'Bajo'
                FOREIGN KEY (documento_identidad) REFERENCES usuarios_registrados (documento_identidad)
            );
        ''')
        
        conn.commit()
        conn.close()
    except sqlite3.Error as e:
        print(f"ERROR FATAL al inicializar la DB: {e}")

# Inicializar la DB al iniciar la aplicación (Garantiza que ambas tablas existan)
with app.app_context():
    init_db()

# -----------------------------------------------------------------
# --- Rutas (Controlador) ---
# -----------------------------------------------------------------

@app.route('/')
def index():
    """Ruta principal."""
    return render_template('index.html')

@app.route('/matematicas')
def matematicas():
    """Ruta para el módulo Matemáticas."""
    return render_template('matematicas.html')

@app.route('/registro', methods=['GET', 'POST'])
def registro():
    """
    Ruta que maneja el Registro O el Inicio de Sesión y redirige a la EVALUACIÓN.
    """
    if request.method == 'POST':
        nombre = request.form.get('nombre')
        documento = request.form.get('documento_identidad')
        
        if not nombre or not documento:
            flash('Error: Ambos campos (nombre y documento) son obligatorios.', 'error') 
            return redirect(url_for('registro'))

        conn = get_db()
        cursor = conn.cursor()
        
        # 1. Intentar buscar al usuario (Inicio de Sesión)
        usuario_existente = cursor.execute(
            "SELECT nombre FROM usuarios_registrados WHERE documento_identidad = ?", 
            (documento,)
        ).fetchone()

        if usuario_existente:
            # 1.b. Si el usuario existe, es un INICIO DE SESIÓN exitoso.
            nombre_existente = usuario_existente['nombre']
            session['documento'] = documento 
            session['intentos_evaluacion'] = 0 
            conn.close()
            flash(f'Bienvenido de nuevo, {nombre_existente}. Iniciando la evaluación.', 'success')
            return redirect(url_for('evaluacion'))
        else:
            # 1.c. Si el usuario NO existe, es un REGISTRO nuevo.
            try:
                cursor.execute(
                    "INSERT INTO usuarios_registrados (nombre, documento_identidad) VALUES (?, ?)",
                    (nombre, documento)
                )
                conn.commit()
                conn.close()
                
                # GUARDAR DOCUMENTO EN SESIÓN
                session['documento'] = documento 
                session['intentos_evaluacion'] = 0 
                
                flash(f'Registro exitoso para {nombre}. ¡Bienvenido! Iniciando la evaluación.', 'success')
                return redirect(url_for('evaluacion'))
                
            except Exception as e:
                conn.close()
                flash(f'Error al procesar el registro: {e}', 'error')
                return redirect(url_for('registro'))
            
    return render_template('registro.html')

@app.route('/historial_login', methods=['POST'])
def historial_login():
    """
    NUEVA RUTA: Maneja el Registro O el Inicio de Sesión y redirige al HISTORIAL.
    """
    nombre = request.form.get('nombre')
    documento = request.form.get('documento_identidad')
    
    if not nombre or not documento:
        flash('Error: Ambos campos (nombre y documento) son obligatorios.', 'error') 
        return redirect(url_for('registro'))

    conn = get_db()
    cursor = conn.cursor()
    
    # 1. Intentar buscar al usuario (Inicio de Sesión)
    usuario_existente = cursor.execute(
        "SELECT nombre FROM usuarios_registrados WHERE documento_identidad = ?", 
        (documento,)
    ).fetchone()

    if usuario_existente:
        # 1.b. Si el usuario existe, es un INICIO DE SESIÓN exitoso.
        nombre_existente = usuario_existente['nombre']
        session['documento'] = documento 
        session['intentos_evaluacion'] = 0 
        conn.close()
        flash(f'Bienvenido, {nombre_existente}. Historial cargado.', 'success')
        return redirect(url_for('historial'))
    else:
        # 1.c. Si el usuario NO existe, es un REGISTRO nuevo.
        try:
            cursor.execute(
                "INSERT INTO usuarios_registrados (nombre, documento_identidad) VALUES (?, ?)",
                (nombre, documento)
            )
            conn.commit()
            conn.close()
            
            # GUARDAR DOCUMENTO EN SESIÓN
            session['documento'] = documento 
            session['intentos_evaluacion'] = 0 
            
            flash(f'Registro exitoso para {nombre}. ¡Bienvenido! Viendo historial.', 'success')
            return redirect(url_for('historial'))
            
        except Exception as e:
            conn.close()
            flash(f'Error al procesar el registro: {e}', 'error')
            return redirect(url_for('registro'))

@app.route('/evaluacion', methods=['GET', 'POST'])
def evaluacion():
    """
    Ruta para la evaluación auditiva. 
    """
    documento = session.get('documento')
    
    if not documento:
        flash("Por favor, regístrate o inicia sesión antes de acceder a la evaluación.", 'warning')
        return redirect(url_for('registro'))

    if request.method == 'POST':
        respuesta_usuario = request.form.get('respuesta').lower()
        intentos_actuales = session.get('intentos_evaluacion', 0)
        
        # ... (Lógica de evaluación existente, sin cambios) ...
        if respuesta_usuario == RESPUESTA_CORRECTA:
            if intentos_actuales == 0:
                resultado_nivel = "Excelente"
                flash('¡Excelente! Nivel Excelente.', 'success')
            else:
                resultado_nivel = "Regular"
                flash('¡Lo lograste! Nivel Regular.', 'success')
            
            guardar_resultado(documento, resultado_nivel)
            session.pop('documento', None)
            session.pop('intentos_evaluacion', None)
            return redirect(url_for('index'))
        else:
            session['intentos_evaluacion'] = intentos_actuales + 1
            
            if session['intentos_evaluacion'] == 1:
                flash('Casiii, pero esa no es la respuesta correcta. Por favor, sigue intentando. Tienes 1 intento más.', 'error')
                return redirect(url_for('evaluacion'))

            elif session['intentos_evaluacion'] == 2:
                resultado_nivel = "Bajo"
                guardar_resultado(documento, resultado_nivel)
                flash(f'Fin de intentos. La respuesta correcta es {RESPUESTA_CORRECTA}. Resultado: Nivel Bajo. Te invitamos a repasar.', 'error')
                session.pop('documento', None)
                session.pop('intentos_evaluacion', None)
                return redirect(url_for('index'))

    return render_template('evaluacion.html')

@app.route('/historial')
def historial():
    """
    Ruta que obtiene y muestra todas las evaluaciones del usuario, incluyendo el conteo.
    """
    documento = session.get('documento')
    
    if not documento:
        flash("Debes registrarte o iniciar sesión para ver tu historial.", 'warning')
        return redirect(url_for('registro'))
        
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        # 1. Consulta para obtener TODAS las evaluaciones
        historial_resultados = cursor.execute(
            "SELECT fecha_evaluacion, resultado FROM evaluaciones WHERE documento_identidad = ? ORDER BY fecha_evaluacion DESC",
            (documento,)
        ).fetchall()
        
        # 2. Consulta para obtener el CONTEO de evaluaciones
        conteo_evaluaciones = cursor.execute(
            "SELECT COUNT(id) AS count FROM evaluaciones WHERE documento_identidad = ?",
            (documento,)
        ).fetchone()['count']
        
        conn.close()
        
        # Pasar el historial y el conteo a la plantilla
        return render_template('historial.html', 
                               historial=historial_resultados,
                               conteo=conteo_evaluaciones)
        
    except sqlite3.Error as e:
        flash(f'Error al cargar el historial: {e}', 'error')
        return redirect(url_for('index'))

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)