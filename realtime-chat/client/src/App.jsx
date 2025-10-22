import React, { useEffect, useState } from 'react';
import io from 'socket.io-client';
import axios from 'axios';

const socket = io('http://localhost:5000');

function App() {
  const [username, setUsername] = useState('');
  const [isSet, setIsSet] = useState(false);
  const [users, setUsers] = useState({});
  const [selectedUser, setSelectedUser] = useState(null);
  const [privateMessages, setPrivateMessages] = useState({});
  const [message, setMessage] = useState('');
  const [file, setFile] = useState(null);

  useEffect(() => {
    socket.on('update_users', (usersList) => setUsers(usersList));
    socket.on('receive_private_message', (msg) => {
      setPrivateMessages((prev) => {
        const sender = msg.from;
        const updated = { ...prev };
        if (!updated[sender]) updated[sender] = [];
        updated[sender].push(msg);
        return updated;
      });
    });
    return () => {
      socket.off('update_users');
      socket.off('receive_private_message');
    };
  }, []);

  const handleSetUsername = (e) => {
    e.preventDefault();
    if (username.trim()) {
      socket.emit('set_username', username);
      setIsSet(true);
    }
  };

  const handleSendPrivate = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;

    let fileUrl = null;
    if (file) {
      const formData = new FormData();
      formData.append('file', file);
      try {
        const res = await axios.post('http://localhost:5000/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        fileUrl = res.data.fileUrl;
      } catch (err) { console.error('Upload error:', err); }
    }

    const msg = { to: selectedUser, from: socket.id, text: message, file: fileUrl };
    socket.emit('send_private_message', msg);

    setPrivateMessages((prev) => {
      const updated = { ...prev };
      if (!updated[selectedUser]) updated[selectedUser] = [];
      updated[selectedUser].push({ from: 'me', text: message, file: fileUrl, time: new Date().toLocaleTimeString() });
      return updated;
    });

    setMessage('');
    setFile(null);
  };

  if (!isSet) {
    return (
      <div style={{ padding: 30 }}>
        <h2>Enter your username 👇</h2>
        <form onSubmit={handleSetUsername}>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            style={{ padding: 10 }}
          />
          <button type="submit" style={{ padding: 10 }}>Join</button>
        </form>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', height: '100vh', padding: 20 }}>
      <div style={{ width: '25%', borderRight: '1px solid #ccc', padding: 10 }}>
        <h3>🟢 Online Users</h3>
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {Object.entries(users).map(([id, name]) =>
            id !== socket.id && (
              <li
                key={id}
                onClick={() => setSelectedUser(id)}
                style={{ cursor: 'pointer', background: selectedUser === id ? '#eee' : '', marginBottom: 8, padding: 8, borderRadius: 5 }}
              >
                {name}
              </li>
            )
          )}
        </ul>
      </div>

      <div style={{ flex: 1, padding: 20 }}>
        {selectedUser ? (
          <>
            <h3>💬 Chat with {users[selectedUser]}</h3>
            <div style={{ border: '1px solid #ccc', padding: 10, height: '70%', overflowY: 'auto', marginBottom: 10 }}>
              {(privateMessages[selectedUser] || []).map((msg, i) => (
                <div key={i} style={{ textAlign: msg.from === 'me' ? 'right' : 'left', marginBottom: 8 }}>
                  <strong>{msg.from === 'me' ? 'You' : users[selectedUser]}</strong>
                  {msg.text && <p>{msg.text}</p>}
                  {msg.file && (
                    msg.file.match(/\.(jpeg|jpg|png|gif)$/i) ? (
                      <img src={msg.file} alt="uploaded" style={{ maxWidth: 200, borderRadius: 8 }} />
                    ) : (
                      <a href={msg.file} target="_blank" rel="noreferrer">📎 {msg.file.split('/').pop()}</a>
                    )
                  )}
                  <br />
                  <small>{msg.time}</small>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendPrivate}>
              <input type="text" placeholder="Type message..." value={message} onChange={(e) => setMessage(e.target.value)} style={{ width: '60%', padding: 10 }} />
              <input type="file" onChange={(e) => setFile(e.target.files[0])} style={{ marginLeft: 10 }} />
              <button type="submit" style={{ padding: 10, marginLeft: 10 }}>Send</button>
            </form>
          </>
        ) : (
          <h3>Select a user to start a chat 💌</h3>
        )}
      </div>
    </div>
  );
}

export default App;
