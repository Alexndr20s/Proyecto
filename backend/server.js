const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json());

// Servir archivos estáticos del frontend
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Almacenamiento en memoria para el historial de la calculadora
let history = [];

// Obtener historial
app.get('/api/history', (req, res) => {
  res.json({ history });
});

// Guardar historial completo (reemplaza)
app.post('/api/history', (req, res) => {
  const { history: newHistory } = req.body;
  if (Array.isArray(newHistory)) {
    history = newHistory;
  }
  res.json({ success: true, history });
});

// Limpiar historial
app.delete('/api/history', (req, res) => {
  history = [];
  res.json({ success: true, history });
});

// Ruta principal (para cualquier ruta no encontrada, servir index.html)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});