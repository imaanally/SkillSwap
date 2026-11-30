
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import "../styles/requests.css";

function Requests() {
  const { user, token } = useAuth();

  const [activeTab, setActiveTab] = useState("Incoming");
  const [requests, setRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchData() {
      try {
        setLoading(true);
        setError("");

        const [requestData, userData, skillData] = await Promise.all([
          apiRequest("/api/requests", {}, token),
          apiRequest("/api/users"),
          apiRequest("/api/skills"),
        ]);

        if (!cancelled) {
          setRequests(requestData);
          setUsers(userData);
          setSkills(skillData);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    if (token) {
      fetchData();
    } else {
      setError("Please log in to view your requests.");
      setLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [token]);

  const currentUserId = Number(user?.id);

  function getRequestDetails(request) {
    const otherUserId =
      request.sender_id === currentUserId
        ? request.receiver_id
        : request.sender_id;

    const otherUser = users.find(
      (item) => Number(item.id) === Number(otherUserId),
    );

    const offeredSkill = skills.find(
      (item) => Number(item.id) === Number(request.offered_skill_id),
    );

    const requestedSkill = skills.find(
      (item) => Number(item.id) === Number(request.requested_skill_id),
    );

    return {
      name: otherUser?.name || "SkillSwap member",
      offeredSkill: offeredSkill?.name || "Unknown skill",
      requestedSkill: requestedSkill?.name || "Unknown skill",
    };
  }

  async function handleRequest(id, newStatus) {
    try {
      setUpdatingId(id);
      setError("");

      const updatedRequest = await apiRequest(
        `/api/requests/${id}`,
        {
          method: "PUT",
          body: JSON.stringify({ status: newStatus }),
        },
        token,
      );

      setRequests((previous) =>
        previous.map((request) =>
          request.id === id ? updatedRequest : request,
        ),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingId(null);
    }
  }

  const displayedRequests = requests.filter((request) => {
    if (activeTab === "Incoming") {
      return (
        Number(request.receiver_id) === currentUserId &&
        request.status === "pending"
      );
    }

    if (activeTab === "Sent") {
      return (
        Number(request.sender_id) === currentUserId &&
        request.status === "pending"
      );
    }

    return request.status === "accepted";
  });

  return (
    <div className="requests-page">
      <p className="welcome-text">
        Grow together, one exchange at a time ✨
      </p>

      <h1>My Requests</h1>
      <p>Manage your skill exchange requests.</p>

      <div className="request-tabs">
        {["Incoming", "Sent", "Accepted"].map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "active-tab" : ""}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {error && <p role="alert">{error}</p>}

      {loading ? (
        <p>Loading your requests...</p>
      ) : (
        <div className="requests-list">
          {displayedRequests.length > 0 ? (
            displayedRequests.map((request) => {
              const details = getRequestDetails(request);

              return (
                <div className="request-card" key={request.id}>
                  <div className="request-card-header">
                    <div className="user-avatar">
                      {details.name.charAt(0).toUpperCase()}
                    </div>

                    <div>
                      <h3>{details.name}</h3>
                      <span>
                        {request.status.charAt(0).toUpperCase() +
                          request.status.slice(1)}
                      </span>
                    </div>
                  </div>

                  <div className="request-skills">
                    <p>
                      Offering: <strong>{details.offeredSkill}</strong>
                    </p>
                    <p>
                      Looking for: <strong>{details.requestedSkill}</strong>
                    </p>
                  </div>

                  <p className="request-message">
                    {request.message || "Let's learn together!"}
                  </p>

                  {activeTab === "Incoming" &&
                    request.status === "pending" && (
                      <div className="request-actions">
                        <button
                          disabled={updatingId === request.id}
                          onClick={() =>
                            handleRequest(request.id, "accepted")
                          }
                        >
                          {updatingId === request.id
                            ? "Updating..."
                            : "Accept"}
                        </button>

                        <button
                          disabled={updatingId === request.id}
                          onClick={() =>
                            handleRequest(request.id, "rejected")
                          }
                        >
                          Decline
                        </button>
                      </div>
                    )}
                </div>
              );
            })
          ) : (
            <p>No {activeTab.toLowerCase()} requests to display.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default Requests;
