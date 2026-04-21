# models.py

class DataManager:
    """Clase para manejar y proporcionar los datos de la aplicación."""
    
    @staticmethod
    def get_module_data():
        """Retorna una lista de módulos con sus descripciones."""
        return [
            {
                "id": "matematicas",
                "title": "Matemáticas",
                "description": "Módulo de Matemáticas. Contiene ejercicios de números, álgebra y geometría. Para abrir, puedes decir: Matemáticas.",
                "image_alt": "Ilustración del módulo de Matemáticas con un libro y una calculadora.",
                "url": "/matematicas"
            },
            {
                "id": "lenguaje",
                "title": "Lenguaje",
                "description": "Módulo de Lenguaje. Para aprender a leer y escribir.",
                "image_alt": "Ilustración del módulo de Lenguaje con un libro abierto.",
                "url": "#" 
            }
        ]