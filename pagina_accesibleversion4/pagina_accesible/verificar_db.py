import sqlite3
import os

# Asegúrate de que esta variable coincida con la de tu app.py
DATABASE = 'accesibilidad_db.db' 

def get_db_connection():
    """Establece la conexión a la base de datos."""
    if not os.path.exists(DATABASE):
        print(f"Error: No se encontró el archivo de base de datos: {DATABASE}")
        return None
    try:
        conn = sqlite3.connect(DATABASE)
        conn.row_factory = sqlite3.Row 
        return conn
    except sqlite3.Error as e:
        print(f"Error al conectar con SQLite: {e}")
        return None

def verificar_usuarios():
    """Consulta y muestra todos los registros de la tabla usuarios_registrados."""
    conn = get_db_connection()
    if conn is None:
        return

    print("\n--- 🔍 RESULTADOS DE LA VERIFICACIÓN DE REGISTROS ---")
    
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT id, nombre, documento_identidad FROM usuarios_registrados")
        registros = cursor.fetchall()
        
        if registros:
            print(f"✅ ÉXITO: Se encontraron {len(registros)} registros en la base de datos.")
            print("--------------------------------------------------")
            
            # Imprimir cada registro
            for fila in registros:
                print(f"ID: {fila['id']}, Nombre: {fila['nombre']}, Documento: {fila['documento_identidad']}")
            print("--------------------------------------------------")
        else:
            print("⚠️ ADVERTENCIA: La tabla 'usuarios_registrados' está vacía. No hay registros para mostrar.")

    except sqlite3.Error as e:
        print(f"❌ Error al ejecutar la consulta SQL: {e}")
        
    finally:
        if conn:
            conn.close()
            print("Conexión a la base de datos cerrada.")

if __name__ == '__main__':
    verificar_usuarios()