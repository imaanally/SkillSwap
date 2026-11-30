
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
          apiRequest("/api/users", {}, token),
          apiRequest("/api/skills", {}, token),
        ]);

        if (!cancelled) {
          setRequests(requestData);
          setUsers(userData);
          setSkills(skillData);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load requests.");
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
      setLoading(false);
      setError("Please log in to view your requests.");
    }

    return () => {
      cancelled = true;
    };
  }, [token]);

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
        token
      );

      setRequests((previous) =>
        previous.map((request) =>
          request.id === id ? updatedRequest : request
        )
      );
    } catch (err) {
      setError(err.message || "Unable to update this request.");
    } finally {
      setUpdatingId(null);
    }
  }

  const currentUserId = Number(user?.id);

  const incomingRequests = requests.filter(
    (request) => request.receiver_id === currentUserId
  );

  const sentRequests = requests.filter(
    (request) => request.sender_id === currentUserId
  );

  const acceptedRequests = requests.filter(
    (request) => request.status === "accepted"
  );

  let displayedRequests = incomingRequests;

  if (activeTab === "Sent") {
    displayedRequests = sentRequests;
  } else if (activeTab === "Accepted") {
    displayedRequests = acceptedRequests;
  }

  function getName(userId) {
    return users.find((person) => person.id === userId)?.name || "SkillSwap member";
  }

  function getSkillName(skillId) {
    return skills.find((skill) => skill.id === skillId)?.name || "Skill";
  }

  function getOtherMember(request) {
    const otherUserId =
      request.sender_id === currentUserId
        ? request.receiver_id
        : request.sender_id;

    return getName(otherUserId);
  }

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
            displayedRequests.map((request) => (
              <div className="request-card" key={request.id}>
                <div className="request-card-header">
                  <div className="user-avatar">
                    {getOtherMember(request).charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <h3>{getOtherMember(request)}</h3>
                    <span>
                      {request.status.charAt(0).toUpperCase() +
                        request.status.slice(1)}
                    </span>
                  </div>
                </div>

                <div className="request-skills">
                  <p>
                    Offering:{" "}
                    <strong>
                      {getSkillName(request.offered_skill_id)}
                    </strong>
                  </p>

                  <p>
                    Looking for:{" "}
                    <strong>
                      {getSkillName(request.requested_skill_id)}
                    </strong>
                  </p>
                </div>

                <p className="request-message">
                  {request.message || "Let's exchange skills and learn together!"}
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
                        {updatingId === request.id ? "Updating..." : "Accept"}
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
            ))
          ) : (
            <p>
              {activeTab === "Incoming"
                ? "You don't have any incoming requests yet."
                : activeTab === "Sent"
                  ? "You haven't sent any requests yet."
                  : "You don't have any accepted requests yet."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default Requests;
