import sqlite3
import os

# Asegúrate de que esta variable coincida con la de tu app.py
DATABASE = 'accesibilidad_db.db'

def get_db_connection():
    """Establece la conexión a la base de datos."""
    if not os.path.exists(DATABASE):
        print("Error: No se encontró el archivo de base de datos 'accesibilidad_db.db'.")
        return None
    try:
        conn = sqlite3.connect(DATABASE)
        conn.row_factory = sqlite3.Row 
        return conn
    except sqlite3.Error as e:
        print(f"Error al conectar con SQLite: {e}")
        return None

def verificar_evaluaciones():
    """Consulta y muestra todos los registros de la tabla evaluaciones."""
    conn = get_db_connection()
    if conn is None:
        return

    print("\n--- 🔍 RESULTADOS DE LA VERIFICACIÓN DE EVALUACIONES ---")
    
    try:
        cursor = conn.cursor()
        # Selecciona el documento, el resultado y la fecha
        cursor.execute("SELECT documento_identidad, resultado, fecha_evaluacion FROM evaluaciones ORDER BY fecha_evaluacion DESC")
        registros = cursor.fetchall()
        
        if registros:
            print(f"✅ ÉXITO: Se encontraron {len(registros)} registros de evaluación en la base de datos.")
            print("----------------------------------------------------------")
            
            for fila in registros:
                print(f"Documento: {fila['documento_identidad']}, Nivel: {fila['resultado']}, Fecha: {fila['fecha_evaluacion']}")
            print("----------------------------------------------------------")
        else:
            print("⚠️ ADVERTENCIA: La tabla 'evaluaciones' está vacía. No hay resultados para mostrar.")

    except sqlite3.Error as e:
        # Esto atrapará el error si la tabla 'evaluaciones' aún no ha sido creada por app.py
        print(f"❌ Error al ejecutar la consulta SQL. ¿Se inicializó la aplicación? Error: {e}")
        
    finally:
        if conn:
            conn.close()
        print("Conexión a la base de datos cerrada.")

if __name__ == '__main__':
    verificar_evaluaciones()