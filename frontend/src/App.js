import React, { useEffect, useState } from "react";

// --- BUG LIVES HERE ---
// This points at port 4000, but the gateway service is actually published
// on port 4001 on the host (see docker-compose.yml port mapping for
// "gateway"). The browser runs on your HOST machine, so it needs the
// HOST-mapped port, not whatever port the container listens on internally.
const GATEWAY_URL = process.env.REACT_APP_GATEWAY_URL || "http://localhost:4000";

function App() {
  const [tasks, setTasks] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${GATEWAY_URL}/tasks`)
      .then((res) => {
        if (!res.ok) throw new Error(`Gateway responded with ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setTasks(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  return (
    <div style={{ fontFamily: "sans-serif", maxWidth: 480, margin: "40px auto" }}>
      <h1>Tasks</h1>
      <p style={{ color: "#666", fontSize: 13 }}>Gateway URL: {GATEWAY_URL}</p>
      {loading && <p>Loading...</p>}
      {error && (
        <p style={{ color: "red" }}>
          Error fetching tasks: {error}. Open devtools → Network/Console for details.
        </p>
      )}
      <ul>
        {tasks.map((t) => (
          <li key={t.id} style={{ textDecoration: t.done ? "line-through" : "none" }}>
            {t.title}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default App;
