
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import AppShell from "../components/AppShell";

function Dashboard() {
  const { user, token } = useAuth();
  const firstName = user?.name?.split(" ")[0] || "there";

  const [sessions, setSessions] = useState([]);
  const [requests, setRequests] = useState([]);
  const [people, setPeople] = useState([]);
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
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

        if (cancelled) return;

        setSessions(sessionData);
        setRequests(requestData);
        setSkills(skillData);

        const currentUserId = Number(user?.id);

        const currentUser = userData.find(
          (item) => Number(item.id) === currentUserId
        );

        const otherMembers = userData
          .filter(
            (item) =>
              Number(item.id) !== currentUserId &&
              item.user_skills?.length > 0
          )
          .slice(0, 3);

        setPeople(otherMembers);

        if (!currentUser) {
          setError("We couldn't load your profile information.");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Couldn't load your dashboard.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    if (token && user?.id) {
      loadDashboard();
    } else {
      setError("Please log in to view your dashboard.");
      setLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [token, user?.id]);

  const currentUserId = Number(user?.id);

  const mySkills =
    user?.user_skills?.length ||
    0;

  const activeRequests = requests.filter(
    (request) => request.status === "pending"
  );

  const upcomingSessions = sessions
    .filter((session) => session.status === "scheduled")
    .sort(
      (a, b) =>
        new Date(a.scheduled_at) - new Date(b.scheduled_at)
    );

  function getOtherMember(session) {
    const otherUserId =
      Number(session.teacher_id) === currentUserId
        ? session.learner_id
        : session.teacher_id;

    return people.concat(
      []
    ).find((member) => Number(member.id) === Number(otherUserId));
  }

  function getMemberName(session) {
    const otherUserId =
      Number(session.teacher_id) === currentUserId
        ? session.learner_id
        : session.teacher_id;

    return sessionMembers.find(
      (member) => Number(member.id) === Number(otherUserId)
    )?.name || "SkillSwap member";
  }

  const sessionMembers = people;

  function getSessionSkill(session) {
    const request = requests.find(
      (item) =>
        Number(item.id) === Number(session.exchange_request_id)
    );

    if (!request) return "Skill exchange";

    const offered = skills.find(
      (skill) => Number(skill.id) === Number(request.offered_skill_id)
    )?.name;

    const requested = skills.find(
      (skill) => Number(skill.id) === Number(request.requested_skill_id)
    )?.name;

    return offered && requested
      ? `${offered} ↔ ${requested}`
      : "Skill exchange";
  }

  function formatSessionDate(value) {
    if (!value) return "Date to be confirmed";

    const date = new Date(value);
    const today = new Date();

    if (date.toDateString() === today.toDateString()) {
      return "Today";
    }

    return date.toLocaleDateString("en-KE", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  }

  const stats = [
    {
      id: 1,
      count: mySkills,
      label: "Skills listed",
      tint: "tint-mint",
    },
    {
      id: 2,
      count: activeRequests.length,
      label: "Requests active",
      tint: "tint-peach",
    },
    {
      id: 3,
      count: upcomingSessions.length,
      label: "Sessions coming up",
      tint: "tint-lavender",
    },
  ];

  return (
    <AppShell>
      <h1 className="page-title">
        Hey {firstName}, ready to swap something today?
      </h1>

      <p className="page-subtitle">
        Your little corner of learning is looking good.
      </p>

      <section className="banner">
        <p className="banner-kicker">Your learning space</p>
        <h2 className="banner-title">
          Curiosity looks good on you.
        </h2>
        <p className="banner-text">
          Find a skill buddy and make today a learning day.
        </p>
        <Link to="/marketplace" className="banner-button">
          Explore skills
        </Link>
      </section>

      {error && (
        <p role="alert" style={{ color: "#c0392b", margin: "16px 0" }}>
          {error}
        </p>
      )}

      <section className="stats-grid">
        {stats.map((stat) => (
          <div key={stat.id} className="stat-card">
            <span className={`stat-badge ${stat.tint}`}>
              {loading ? "..." : stat.count}
            </span>
            <div>
              <p className="stat-label">{stat.label}</p>
              <p className="stat-hint">
                {loading ? "Loading your activity..." : "Keep your momentum!"}
              </p>
            </div>
          </div>
        ))}
      </section>

      <div className="dash-grid">
        <section className="ui-card">
          <h2 className="ui-card-title">Your next sessions</h2>
          <p className="ui-card-text">
            Little plans, big progress.
          </p>

          {loading ? (
            <p>Loading your sessions...</p>
          ) : upcomingSessions.length > 0 ? (
            upcomingSessions.slice(0, 3).map((session) => (
              <div className="session-row" key={session.id}>
                <div>
                  <p className="session-when">
                    {formatSessionDate(session.scheduled_at)}
                  </p>
                  <p className="session-title">
                    {getSessionSkill(session)}
                  </p>
                  <p className="session-with">
                    with {getMemberName(session)}
                  </p>
                </div>
                <Link to="/sessions" aria-label="View session">
                  →
                </Link>
              </div>
            ))
          ) : (
            <p className="ui-card-text">
              No upcoming sessions yet. Find someone to swap skills with!
            </p>
          )}

          <Link to="/sessions" className="btn-soft">
            View sessions
          </Link>
        </section>

        <section className="ui-card">
          <h2 className="ui-card-title">
            People you might click with
          </h2>
          <p className="ui-card-text">
            A few friendly faces to get you started.
          </p>

          {loading ? (
            <p>Finding SkillSwap members...</p>
          ) : people.length > 0 ? (
            people.map((person, index) => {
              const firstSkill = person.user_skills?.[0]?.skill?.name;
              const initials = person.name
                .split(" ")
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();

              const tints = [
                "tint-peach",
                "tint-mint",
                "tint-sun",
              ];

              return (
                <div className="person-row" key={person.id}>
                  <span className={`person-avatar ${tints[index % 3]}`}>
                    {initials}
                  </span>

                  <div className="person-info">
                    <p className="person-name">{person.name}</p>
                    <p className="person-skill">
                      {firstSkill || "SkillSwap member"}
                    </p>
                  </div>

                  <Link
                    to={`/members/${person.id}`}
                    className="btn-soft"
                  >
                    View profile
                  </Link>
                </div>
              );
            })
          ) : (
            <p className="ui-card-text">
              No other members with listed skills yet. Check back soon!
            </p>
          )}

          <Link to="/marketplace" className="btn-soft">
            Explore marketplace
          </Link>
        </section>
      </div>
    </AppShell>
  );
}

export default Dashboard;
