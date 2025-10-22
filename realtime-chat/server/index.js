// server/index.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const multer = require('multer');
const path = require('path');

const app = express();
const server = http.createServer(app);

app.use(cors({
  origin: 'http://localhost:5173',
  methods: ['GET', 'POST']
}));

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Multer setup for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, 'uploads')),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// HTTP endpoint to upload file
app.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).send('No file uploaded');
  const fileUrl = `http://localhost:5000/uploads/${req.file.filename}`;
  res.json({ fileUrl });
});

const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST']
  }
});

const users = {}; // socket.id -> username

io.on('connection', (socket) => {
  console.log('🟢 User connected:', socket.id);

  // Set username
  socket.on('set_username', (username) => {
    users[socket.id] = username;
    io.emit('update_users', users);
  });

  // Join chat room
  socket.on('join_room', (room) => socket.join(room));

  // Room message
  socket.on('send_room_message', ({ room, sender, text }) => {
    const msg = { sender, text, time: new Date().toLocaleTimeString() };
    io.to(room).emit('receive_room_message', msg);
  });

  // Private message
  socket.on('send_private_message', ({ to, from, text, file }) => {
    const msg = { from, text, file, time: new Date().toLocaleTimeString() };
    io.to(to).emit('receive_private_message', msg);
  });

  socket.on('disconnect', () => {
    console.log(`🔴 ${users[socket.id] || 'User'} disconnected`);
    delete users[socket.id];
    io.emit('update_users', users);
  });
});

const PORT = 5000;
server.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
