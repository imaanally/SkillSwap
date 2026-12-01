
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import "../styles/sessions.css";

function Sessions() {
  const { user, token } = useAuth();

  const [activeTab, setActiveTab] = useState("Upcoming");
  const [sessions, setSessions] = useState([]);
  const [requests, setRequests] = useState([]);
  const [users, setUsers] = useState([]);
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  const [showReview, setShowReview] = useState(null);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function fetchData() {
      try {
        setLoading(true);
        setError("");

        const [sessionData, requestData, userData, skillData] =
          await Promise.all([
            apiRequest("/api/sessions", {}, token),
            apiRequest("/api/requests", {}, token),
            apiRequest("/api/users"),
            apiRequest("/api/skills"),
          ]);

        if (!cancelled) {
          setSessions(sessionData);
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
      setError("Please log in to view your sessions.");
      setLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [token]);

  const currentUserId = Number(user?.id);

  function getSessionDetails(session) {
    const otherUserId =
      Number(session.teacher_id) === currentUserId
        ? session.learner_id
        : session.teacher_id;

    const otherUser = users.find(
      (item) => Number(item.id) === Number(otherUserId),
    );

    const exchangeRequest = requests.find(
      (item) =>
        Number(item.id) === Number(session.exchange_request_id),
    );

    let skillName = "Skill exchange";

    if (exchangeRequest) {
      const skillId =
        Number(session.teacher_id) === currentUserId
          ? exchangeRequest.offered_skill_id
          : exchangeRequest.requested_skill_id;

      const skill = skills.find(
        (item) => Number(item.id) === Number(skillId),
      );

      if (skill) {
        skillName = skill.name;
      }
    }

    return {
      name: otherUser?.name || "SkillSwap member",
      skill: skillName,
    };
  }

  function formatDate(value) {
    if (!value) return "Date not set";

    return new Date(value).toLocaleDateString("en-KE", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  function formatTime(value) {
    if (!value) return "Time not set";

    return new Date(value).toLocaleTimeString("en-KE", {
      hour: "numeric",
      minute: "2-digit",
    });
  }

  async function markCompleted(id) {
    try {
      setUpdatingId(id);
      setError("");

      const updatedSession = await apiRequest(
        `/api/sessions/${id}`,
        {
          method: "PUT",
          body: JSON.stringify({ status: "completed" }),
        },
        token,
      );

      setSessions((previous) =>
        previous.map((session) =>
          session.id === id ? updatedSession : session,
        ),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingId(null);
    }
  }

  async function submitReview(sessionId) {
    try {
      setSubmittingReview(true);
      setError("");

      await apiRequest(
        "/api/reviews",
        {
          method: "POST",
          body: JSON.stringify({
            session_id: sessionId,
            rating,
            comment: review.trim() || null,
          }),
        },
        token,
      );

      setReview("");
      setRating(5);
      setShowReview(null);
      alert("Thank you! Your review has been submitted.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingReview(false);
    }
  }

  const upcomingSessions = sessions.filter(
    (session) => session.status === "scheduled",
  );

  const pastSessions = sessions.filter(
    (session) =>
      session.status === "completed" ||
      session.status === "cancelled",
  );

  const displayedSessions =
    activeTab === "Upcoming" ? upcomingSessions : pastSessions;

  return (
    <div className="sessions-page">
      <p className="welcome-text">
        Keep learning and growing together ✨
      </p>

      <h1>My Sessions</h1>
      <p>Manage your learning sessions and exchange experiences.</p>

      <div className="session-tabs">
        {["Upcoming", "Past"].map((tab) => (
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
        <p>Loading your sessions...</p>
      ) : (
        <div className="sessions-list">
          {displayedSessions.length > 0 ? (
            displayedSessions.map((session) => {
              const details = getSessionDetails(session);

              return (
                <div className="session-card" key={session.id}>
                  <div className="session-card-header">
                    <div className="user-avatar">
                      {details.name.charAt(0).toUpperCase()}
                    </div>

                    <div>
                      <h3>{details.name}</h3>
                      <span>
                        {session.status.charAt(0).toUpperCase() +
                          session.status.slice(1)}
                      </span>
                    </div>
                  </div>

                  <div className="session-details">
                    <p>
                      Skill: <strong>{details.skill}</strong>
                    </p>
                    <p>Date: {formatDate(session.scheduled_at)}</p>
                    <p>Time: {formatTime(session.scheduled_at)}</p>
                    <p>Duration: {session.duration_minutes} minutes</p>

                    {session.meeting_link && (
                      <p>
                        Meeting:{" "}
                        <a
                          href={session.meeting_link}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Join session
                        </a>
                      </p>
                    )}
                  </div>

                  {activeTab === "Upcoming" &&
                    session.status === "scheduled" && (
                      <button
                        className="complete-session-button"
                        disabled={updatingId === session.id}
                        onClick={() => markCompleted(session.id)}
                      >
                        {updatingId === session.id
                          ? "Updating..."
                          : "Mark as completed"}
                      </button>
                    )}

                  {activeTab === "Past" &&
                    session.status === "completed" && (
                      <button
                        className="review-session-button"
                        onClick={() => setShowReview(session.id)}
                      >
                        Leave a review
                      </button>
                    )}

                  {showReview === session.id && (
                    <div className="review-form">
                      <h4>Leave your review</h4>

                      <label htmlFor={`rating-${session.id}`}>
                        Rating
                      </label>

                      <select
                        id={`rating-${session.id}`}
                        value={rating}
                        onChange={(e) =>
                          setRating(Number(e.target.value))
                        }
                      >
                        <option value={5}>5 - Excellent</option>
                        <option value={4}>4 - Very good</option>
                        <option value={3}>3 - Good</option>
                        <option value={2}>2 - Fair</option>
                        <option value={1}>1 - Poor</option>
                      </select>

                      <textarea
                        placeholder="Share your experience..."
                        value={review}
                        onChange={(e) => setReview(e.target.value)}
                      />

                      <button
                        disabled={submittingReview}
                        onClick={() => submitReview(session.id)}
                      >
                        {submittingReview
                          ? "Submitting..."
                          : "Submit review"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowReview(null);
                          setReview("");
                          setRating(5);
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <p>No {activeTab.toLowerCase()} sessions to display.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default Sessions;
