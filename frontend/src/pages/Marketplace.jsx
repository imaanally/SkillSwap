
import { useEffect, useState } from "react";
import SkillCard from "../components/SkillCard";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import "../styles/marketplace.css";

function Marketplace() {
  const { user } = useAuth();

  const [people, setPeople] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All categories");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function fetchMembers() {
      try {
        setLoading(true);
        setError("");

        const users = await apiRequest("/api/users");

        const realMembers = users
          .filter((member) => Number(member.id) !== Number(user?.id))
          .map((member) => {
            const teachingSkills =
              member.user_skills
                ?.filter((item) => item.type === "teach")
                .map((item) => item.skill?.name)
                .filter(Boolean) || [];

            const learningSkills =
              member.user_skills
                ?.filter((item) => item.type === "learn")
                .map((item) => item.skill?.name)
                .filter(Boolean) || [];

            return {
              id: member.id,
              name: member.name,
              teachSkill: teachingSkills.join(", ") || "Not added yet",
              learnSkill: learningSkills.join(", ") || "Not added yet",
            };
          });

        if (!cancelled) {
          setPeople(realMembers);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Could not load members.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchMembers();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const categories = [
    ...new Set(
      people.flatMap((person) =>
        person.teachSkill === "Not added yet"
          ? []
          : person.teachSkill.split(", ")
      )
    ),
  ];

  const filteredPeople = people.filter((person) => {
    const matchesSearch =
      person.name.toLowerCase().includes(search.toLowerCase()) ||
      person.teachSkill.toLowerCase().includes(search.toLowerCase()) ||
      person.learnSkill.toLowerCase().includes(search.toLowerCase());

    const matchesCategory =
      category === "All categories" ||
      person.teachSkill.split(", ").includes(category);

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="marketplace-page">
      <p className="welcome-text">
        Good things happen when we learn together ✨
      </p>

      <h1>Find your next skill swap</h1>

      <p>Search for a skill, meet a person, start learning.</p>

      <div className="marketplace-search">
        <input
          type="text"
          placeholder="Search skills or people..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option>All categories</option>
          {categories.map((skill) => (
            <option key={skill}>{skill}</option>
          ))}
        </select>

        <button type="button">Search</button>
      </div>

      <div className="marketplace-heading">
        <h2>People to learn with</h2>

        <button
          type="button"
          onClick={() => {
            setSearch("");
            setCategory("All categories");
          }}
        >
          See everyone →
        </button>
      </div>

      {loading ? (
        <p>Finding your community...</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : filteredPeople.length > 0 ? (
        <div className="skill-card-grid">
          {filteredPeople.map((person) => (
            <SkillCard
              key={person.id}
              id={person.id}
              name={person.name}
              teachSkill={person.teachSkill}
              learnSkill={person.learnSkill}
            />
          ))}
        </div>
      ) : (
        <div className="marketplace-empty">
          <h2>
            {people.length === 0
              ? "No members to show just yet"
              : "No matching people found"}
          </h2>
          <p>
            {people.length === 0
              ? "Invite a friend to join SkillSwap and start exchanging skills together."
              : "Try another search or category."}
          </p>
        </div>
      )}
    </div>
  );
}

export default Marketplace;
