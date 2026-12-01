
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppShell from "../components/AppShell";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import "../styles/marketplace.css";

function MemberProfile() {
  const { id } = useParams();
  const { user, token } = useAuth();

  const [member, setMember] = useState(null);
  const [mySkills, setMySkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [offeredSkillId, setOfferedSkillId] = useState("");
  const [requestedSkillId, setRequestedSkillId] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [requestError, setRequestError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function fetchMember() {
      try {
        setLoading(true);
        setError("");

        const users = await apiRequest("/api/users");
        const foundMember = users.find(
          (item) => Number(item.id) === Number(id),
        );

        if (!foundMember) {
          throw new Error("Member not found.");
        }

        const currentMember = users.find(
          (item) => Number(item.id) === Number(user?.id),
        );

        if (!cancelled) {
          setMember(foundMember);

          const teachingSkills =
            currentMember?.user_skills?.filter(
              (item) => item.type === "teach",
            ) || [];

          setMySkills(teachingSkills);

          const memberTeachingSkills =
            foundMember.user_skills?.filter(
              (item) => item.type === "teach",
            ) || [];

          setOfferedSkillId(
            teachingSkills.length
              ? String(teachingSkills[0].skill.id)
              : "",
          );

          setRequestedSkillId(
            memberTeachingSkills.length
              ? String(memberTeachingSkills[0].skill.id)
              : "",
          );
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

    fetchMember();

    return () => {
      cancelled = true;
    };
  }, [id, user?.id]);

  async function handleSendRequest(event) {
    event.preventDefault();

    setRequestError("");
    setSuccessMessage("");

    if (!token) {
      setRequestError("Please log in to send a skill swap request.");
      return;
    }

    if (Number(user?.id) === Number(id)) {
      setRequestError("You cannot send a request to yourself.");
      return;
    }

    if (!offeredSkillId || !requestedSkillId) {
      setRequestError(
        "Choose one skill to offer and one skill you want to learn.",
      );
      return;
    }

    try {
      setSending(true);

      await apiRequest(
        "/api/requests",
        {
          method: "POST",
          body: JSON.stringify({
            receiver_id: Number(id),
            offered_skill_id: Number(offeredSkillId),
            requested_skill_id: Number(requestedSkillId),
            message: message.trim() || null,
          }),
        },
        token,
      );

      setSuccessMessage(
        `Your skill swap request has been sent to ${member.name}!`,
      );
      setMessage("");
    } catch (err) {
      setRequestError(err.message);
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <AppShell>
        <div className="marketplace-page">
          <p>Loading member profile...</p>
        </div>
      </AppShell>
    );
  }

  if (error || !member) {
    return (
      <AppShell>
        <div className="marketplace-page">
          <h1>Member not found</h1>
          <p>{error || "This member could not be found."}</p>
          <Link to="/marketplace">← Back to marketplace</Link>
        </div>
      </AppShell>
    );
  }

  const teachingSkills =
    member.user_skills?.filter((item) => item.type === "teach") || [];

  const learningSkills =
    member.user_skills?.filter((item) => item.type === "learn") || [];

  const isOwnProfile = Number(user?.id) === Number(member.id);

  return (
    <AppShell>
      <div className="marketplace-page">
        <Link to="/marketplace" className="auth-link">
          ← Back to marketplace
        </Link>

        <section className="profile-head">
          <div className="profile-id">
            <div className="profile-avatar">
              {member.name.charAt(0).toUpperCase()}
            </div>

            <div>
              <h1 className="profile-name">{member.name}</h1>
              <p className="profile-tag">SkillSwap member</p>
            </div>
          </div>
        </section>

        <div className="profile-grid">
          <section className="ui-card">
            <h2 className="ui-card-title">About me</h2>
            <p className="info-text">
              {member.bio || "This member hasn't added a bio yet."}
            </p>
          </section>

          <div className="profile-column">
            <section className="ui-card">
              <h2 className="ui-card-title">Skills I can teach</h2>

              {teachingSkills.length > 0 ? (
                teachingSkills.map((item) => (
                  <div className="skill-row skill-row-teach" key={item.id}>
                    <span>{item.skill.name}</span>
                    <span className="skill-level skill-level-teach">
                      Can teach
                    </span>
                  </div>
                ))
              ) : (
                <p className="info-text">No teaching skills added yet.</p>
              )}
            </section>

            <section className="ui-card">
              <h2 className="ui-card-title">Skills I want to learn</h2>

              {learningSkills.length > 0 ? (
                learningSkills.map((item) => (
                  <div className="skill-row skill-row-learn" key={item.id}>
                    <span>{item.skill.name}</span>
                    <span className="skill-level skill-level-learn">
                      Wants to learn
                    </span>
                  </div>
                ))
              ) : (
                <p className="info-text">No learning skills added yet.</p>
              )}
            </section>
          </div>
        </div>

        {!isOwnProfile && (
          <section className="ui-card" style={{ marginTop: "24px" }}>
            <h2 className="ui-card-title">Request a skill swap ✨</h2>

            <p className="info-text">
              Exchange knowledge with {member.name}. Choose what you can
              teach and what you'd like to learn.
            </p>

            {mySkills.length === 0 ? (
              <p className="info-text">
                Add at least one teaching skill to your profile before
                sending a request.
                {" "}
                <Link to="/profile">Update your profile</Link>
              </p>
            ) : teachingSkills.length === 0 ? (
              <p className="info-text">
                This member hasn't added any teaching skills yet.
              </p>
            ) : (
              <form onSubmit={handleSendRequest}>
                <div style={{ marginBottom: "16px" }}>
                  <label
                    htmlFor="offered-skill"
                    style={{ display: "block", marginBottom: "8px" }}
                  >
                    What can you teach?
                  </label>

                  <select
                    id="offered-skill"
                    value={offeredSkillId}
                    onChange={(event) =>
                      setOfferedSkillId(event.target.value)
                    }
                    required
                    style={{
                      width: "100%",
                      padding: "12px",
                      borderRadius: "10px",
                      border: "1px solid #ddd",
                    }}
                  >
                    <option value="">Choose a skill</option>
                    {mySkills.map((item) => (
                      <option
                        key={item.id}
                        value={item.skill.id}
                      >
                        {item.skill.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: "16px" }}>
                  <label
                    htmlFor="requested-skill"
                    style={{ display: "block", marginBottom: "8px" }}
                  >
                    What would you like to learn?
                  </label>

                  <select
                    id="requested-skill"
                    value={requestedSkillId}
                    onChange={(event) =>
                      setRequestedSkillId(event.target.value)
                    }
                    required
                    style={{
                      width: "100%",
                      padding: "12px",
                      borderRadius: "10px",
                      border: "1px solid #ddd",
                    }}
                  >
                    <option value="">Choose a skill</option>
                    {teachingSkills.map((item) => (
                      <option
                        key={item.id}
                        value={item.skill.id}
                      >
                        {item.skill.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: "16px" }}>
                  <label
                    htmlFor="request-message"
                    style={{ display: "block", marginBottom: "8px" }}
                  >
                    Message (optional)
                  </label>

                  <textarea
                    id="request-message"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    placeholder={`Hi ${member.name}! I'd love to exchange skills with you.`}
                    rows={4}
                    style={{
                      width: "100%",
                      padding: "12px",
                      borderRadius: "10px",
                      border: "1px solid #ddd",
                      resize: "vertical",
                    }}
                  />
                </div>

                {requestError && (
                  <p role="alert" style={{ color: "#c0392b" }}>
                    {requestError}
                  </p>
                )}

                {successMessage && (
                  <p role="status" style={{ color: "#228b63" }}>
                    {successMessage}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={sending}
                  className="primary-button"
                >
                  {sending ? "Sending..." : "Send skill swap request"}
                </button>
              </form>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}

export default MemberProfile;
