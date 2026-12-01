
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
  const [reviewedSessionIds, setReviewedSessionIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [schedulingId, setSchedulingId] = useState(null);
  const [scheduleForms, setScheduleForms] = useState({});
  const [showReview, setShowReview] = useState(null);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const currentUserId = Number(user?.id);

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

        const reviewedIds = [];

        // Check which sessions the current user has already reviewed.
        await Promise.all(
          sessionData.map(async (session) => {
            const otherUserId =
              Number(session.teacher_id) === currentUserId
                ? session.learner_id
                : session.teacher_id;

            try {
              const reviews = await apiRequest(
                `/api/reviews/${otherUserId}`,
                {},
                token
              );

              const alreadyReviewed = reviews.some(
                (item) =>
                  Number(item.session_id) === Number(session.id) &&
                  Number(item.reviewer_id) === currentUserId
              );

              if (alreadyReviewed) {
                reviewedIds.push(Number(session.id));
              }
            } catch {
              // Keep the page usable if review history cannot be loaded.
            }
          })
        );

        if (!cancelled) {
          setSessions(sessionData);
          setRequests(requestData);
          setUsers(userData);
          setSkills(skillData);
          setReviewedSessionIds(reviewedIds);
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

    if (token && user?.id) {
      fetchData();
    } else {
      setError("Please log in to view your sessions.");
      setLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [token, currentUserId]);

  function getOtherMember(request) {
    const otherUserId =
      Number(request.sender_id) === currentUserId
        ? request.receiver_id
        : request.sender_id;

    return users.find(
      (item) => Number(item.id) === Number(otherUserId)
    );
  }

  function getSkillName(skillId) {
    return (
      skills.find(
        (item) => Number(item.id) === Number(skillId)
      )?.name || "Unknown skill"
    );
  }

  function getSessionDetails(session) {
    const otherUserId =
      Number(session.teacher_id) === currentUserId
        ? session.learner_id
        : session.teacher_id;

    const otherUser = users.find(
      (item) => Number(item.id) === Number(otherUserId)
    );

    const exchangeRequest = requests.find(
      (item) =>
        Number(item.id) === Number(session.exchange_request_id)
    );

    let skillName = "Skill exchange";

    if (exchangeRequest) {
      skillName = `${getSkillName(
        exchangeRequest.offered_skill_id
      )} ↔ ${getSkillName(exchangeRequest.requested_skill_id)}`;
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

  function getScheduleForm(requestId) {
    return (
      scheduleForms[requestId] || {
        scheduled_at: "",
        duration_minutes: "60",
        meeting_link: "",
        notes: "",
      }
    );
  }

  function updateScheduleForm(requestId, field, value) {
    setScheduleForms((previous) => ({
      ...previous,
      [requestId]: {
        ...getScheduleForm(requestId),
        [field]: value,
      },
    }));
  }

  async function scheduleSession(event, requestId) {
    event.preventDefault();

    const form = getScheduleForm(requestId);

    if (!form.scheduled_at) {
      setError("Please choose a date and time for the session.");
      return;
    }

    try {
      setSchedulingId(requestId);
      setError("");
      setSuccess("");

      const newSession = await apiRequest(
        "/api/sessions",
        {
          method: "POST",
          body: JSON.stringify({
            exchange_request_id: requestId,
            scheduled_at: form.scheduled_at,
            duration_minutes: Number(form.duration_minutes),
            meeting_link: form.meeting_link.trim() || null,
            notes: form.notes.trim() || null,
          }),
        },
        token
      );

      setSessions((previous) => [...previous, newSession]);
      setSuccess("Your learning session has been scheduled! 🎉");

      setScheduleForms((previous) => ({
        ...previous,
        [requestId]: {
          scheduled_at: "",
          duration_minutes: "60",
          meeting_link: "",
          notes: "",
        },
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSchedulingId(null);
    }
  }

  async function markCompleted(id) {
    try {
      setUpdatingId(id);
      setError("");
      setSuccess("");

      const updatedSession = await apiRequest(
        `/api/sessions/${id}`,
        {
          method: "PUT",
          body: JSON.stringify({ status: "completed" }),
        },
        token
      );

      setSessions((previous) =>
        previous.map((session) =>
          Number(session.id) === Number(id)
            ? updatedSession
            : session
        )
      );

      setSuccess("Session marked as completed! 🎉");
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
        token
      );

      setReviewedSessionIds((previous) => [
        ...previous,
        Number(sessionId),
      ]);

      setReview("");
      setRating(5);
      setShowReview(null);
      setSuccess("Thank you! Your review has been submitted. ❤️");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingReview(false);
    }
  }

  // An exchange should only be scheduled once.
  // Completed and cancelled sessions also count as existing sessions.
  const existingSessionRequestIds = new Set(
    sessions.map((session) =>
      Number(session.exchange_request_id)
    )
  );

  const acceptedRequestsToSchedule = requests.filter(
    (request) =>
      request.status === "accepted" &&
      !existingSessionRequestIds.has(Number(request.id)) &&
      (
        Number(request.sender_id) === currentUserId ||
        Number(request.receiver_id) === currentUserId
      )
  );

  const upcomingSessions = sessions.filter(
    (session) => session.status === "scheduled"
  );

  const pastSessions = sessions.filter(
    (session) =>
      session.status === "completed" ||
      session.status === "cancelled"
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

      {error && (
        <p role="alert" style={{ color: "#c0392b", margin: "12px 0" }}>
          {error}
        </p>
      )}

      {success && (
        <p role="status" style={{ color: "#23865b", margin: "12px 0" }}>
          {success}
        </p>
      )}

      {!loading && acceptedRequestsToSchedule.length > 0 && (
        <section style={{ margin: "28px 0" }}>
          <h2>Accepted exchanges 🎉</h2>
          <p>Choose a date and time to arrange your learning session.</p>

          <div className="sessions-list">
            {acceptedRequestsToSchedule.map((request) => {
              const otherMember = getOtherMember(request);
              const form = getScheduleForm(request.id);

              return (
                <div className="session-card" key={request.id}>
                  <h3>
                    Schedule with {otherMember?.name || "SkillSwap member"}
                  </h3>

                  <p>
                    Skills:{" "}
                    <strong>
                      {getSkillName(request.offered_skill_id)}
                      {" ↔ "}
                      {getSkillName(request.requested_skill_id)}
                    </strong>
                  </p>

                  <form
                    onSubmit={(event) =>
                      scheduleSession(event, request.id)
                    }
                    style={{
                      display: "grid",
                      gap: "14px",
                      marginTop: "18px",
                    }}
                  >
                    <label style={{ display: "grid", gap: "6px" }}>
                      Date and time
                      <input
                        type="datetime-local"
                        required
                        min={new Date().toISOString().slice(0, 16)}
                        value={form.scheduled_at}
                        onChange={(event) =>
                          updateScheduleForm(
                            request.id,
                            "scheduled_at",
                            event.target.value
                          )
                        }
                        style={{ padding: "12px", borderRadius: "8px" }}
                      />
                    </label>

                    <label style={{ display: "grid", gap: "6px" }}>
                      Duration
                      <select
                        value={form.duration_minutes}
                        onChange={(event) =>
                          updateScheduleForm(
                            request.id,
                            "duration_minutes",
                            event.target.value
                          )
                        }
                        style={{ padding: "12px", borderRadius: "8px" }}
                      >
                        <option value="30">30 minutes</option>
                        <option value="45">45 minutes</option>
                        <option value="60">1 hour</option>
                        <option value="90">1 hour 30 minutes</option>
                        <option value="120">2 hours</option>
                      </select>
                    </label>

                    <label style={{ display: "grid", gap: "6px" }}>
                      Meeting link (optional)
                      <input
                        type="url"
                        placeholder="https://meet.google.com/..."
                        value={form.meeting_link}
                        onChange={(event) =>
                          updateScheduleForm(
                            request.id,
                            "meeting_link",
                            event.target.value
                          )
                        }
                        style={{ padding: "12px", borderRadius: "8px" }}
                      />
                    </label>

                    <label style={{ display: "grid", gap: "6px" }}>
                      Notes (optional)
                      <textarea
                        placeholder="Anything you'd like to prepare?"
                        value={form.notes}
                        onChange={(event) =>
                          updateScheduleForm(
                            request.id,
                            "notes",
                            event.target.value
                          )
                        }
                        rows={3}
                        style={{ padding: "12px", borderRadius: "8px" }}
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={schedulingId === request.id}
                    >
                      {schedulingId === request.id
                        ? "Scheduling..."
                        : "Schedule session"}
                    </button>
                  </form>
                </div>
              );
            })}
          </div>
        </section>
      )}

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

      {loading ? (
        <p>Loading your sessions...</p>
      ) : (
        <div className="sessions-list">
          {displayedSessions.length > 0 ? (
            displayedSessions.map((session) => {
              const details = getSessionDetails(session);
              const hasReviewed = reviewedSessionIds.includes(
                Number(session.id)
              );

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
                      Skills: <strong>{details.skill}</strong>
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

                    {session.notes && <p>Notes: {session.notes}</p>}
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
                    session.status === "completed" &&
                    !hasReviewed && (
                      <button
                        className="review-session-button"
                        onClick={() => setShowReview(session.id)}
                      >
                        Leave a review
                      </button>
                    )}

                  {activeTab === "Past" &&
                    session.status === "completed" &&
                    hasReviewed && (
                      <p style={{ color: "#23865b", marginTop: "12px" }}>
                        ✓ Review submitted
                      </p>
                    )}

                  {showReview === session.id && !hasReviewed && (
                    <div className="review-form">
                      <h4>Leave your review</h4>

                      <label htmlFor={`rating-${session.id}`}>
                        Rating
                      </label>

                      <select
                        id={`rating-${session.id}`}
                        value={rating}
                        onChange={(event) =>
                          setRating(Number(event.target.value))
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
                        onChange={(event) => setReview(event.target.value)}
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
