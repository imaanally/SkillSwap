
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import AppShell from "../components/AppShell";
import { getInitials } from "../utils/getInitials";
import { apiRequest } from "../services/api";

function Profile() {
  const { user, token, updateUser } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [formData, setFormData] = useState({
    name: user?.name || "",
    email: user?.email || "",
    bio: user?.bio || "",
    location: user?.location || "",
    availability: user?.availability || "",
    skillsOffered: [],
    skillsWanted: [],
  });

  const [availableSkills, setAvailableSkills] = useState([]);
  const [userSkills, setUserSkills] = useState([]);

  useEffect(() => {
    async function loadProfile() {
      try {
        setIsLoading(true);
        setError("");

        const [allSkills, allUsers] = await Promise.all([
          apiRequest("/api/skills"),
          apiRequest("/api/users"),
        ]);

        const currentProfile = allUsers.find(
          (member) => member.id === user?.id
        );

        if (!currentProfile) {
          throw new Error("Could not load your profile.");
        }

        const skills = currentProfile.user_skills || [];

        setAvailableSkills(allSkills);
        setUserSkills(skills);

        setFormData({
          name: currentProfile.name || "",
          email: user?.email || "",
          bio: currentProfile.bio || "",
          location: currentProfile.location || "",
          availability: currentProfile.availability || "",
          skillsOffered: skills
            .filter((item) => item.type === "teach")
            .map((item) => item.skill.name),
          skillsWanted: skills
            .filter((item) => item.type === "learn")
            .map((item) => item.skill.name),
        });

        updateUser({
          name: currentProfile.name,
          bio: currentProfile.bio,
          location: currentProfile.location,
          availability: currentProfile.availability,
        });
      } catch (err) {
        setError(err.message || "Could not load your profile.");
      } finally {
        setIsLoading(false);
      }
    }

    if (user?.id) {
      loadProfile();
    }
  }, [user?.id]);

  const handleChange = (e) => {
    setFormData((current) => ({
      ...current,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSkillChange = (field, value) => {
    setFormData((current) => ({
      ...current,
      [field]: value
        .split(",")
        .map((skill) => skill.trim())
        .filter(Boolean),
    }));
  };

  const saveSkills = async (type, desiredNames) => {
    const existingEntries = userSkills.filter(
      (item) => item.type === type
    );

    const desiredSkills = desiredNames.map((name) => {
      const match = availableSkills.find(
        (skill) => skill.name.toLowerCase() === name.toLowerCase()
      );

      if (!match) {
        throw new Error(
          `"${name}" is not in the SkillSwap skill list. Please choose an existing skill.`
        );
      }

      return match;
    });

    const toRemove = existingEntries.filter(
      (entry) =>
        !desiredSkills.some(
          (skill) => skill.id === entry.skill.id
        )
    );

    const toAdd = desiredSkills.filter(
      (skill) =>
        !existingEntries.some(
          (entry) => entry.skill.id === skill.id
        )
    );

    for (const entry of toRemove) {
      await apiRequest(
        `/api/user-skills/${entry.id}`,
        { method: "DELETE" },
        token
      );
    }

    for (const skill of toAdd) {
      await apiRequest(
        "/api/user-skills",
        {
          method: "POST",
          body: JSON.stringify({
            skill_id: skill.id,
            type,
          }),
        },
        token
      );
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();

    try {
      setIsSaving(true);
      setError("");
      setSuccess("");

      if (!user?.id || !token) {
        throw new Error("Please log in again to update your profile.");
      }

      await Promise.all([
        saveSkills("teach", formData.skillsOffered),
        saveSkills("learn", formData.skillsWanted),
      ]);

      const updatedUser = await apiRequest(
        `/api/users/${user.id}`,
        {
          method: "PUT",
          body: JSON.stringify({
            name: formData.name,
            bio: formData.bio,
            location: formData.location,
            availability: formData.availability,
          }),
        },
        token
      );

      updateUser(updatedUser);

      const refreshedUsers = await apiRequest("/api/users");
      const refreshedProfile = refreshedUsers.find(
        (member) => member.id === user.id
      );

      if (refreshedProfile) {
        const refreshedSkills = refreshedProfile.user_skills || [];

        setUserSkills(refreshedSkills);

        setFormData({
          name: refreshedProfile.name || "",
          email: user.email || "",
          bio: refreshedProfile.bio || "",
          location: refreshedProfile.location || "",
          availability: refreshedProfile.availability || "",
          skillsOffered: refreshedSkills
            .filter((item) => item.type === "teach")
            .map((item) => item.skill.name),
          skillsWanted: refreshedSkills
            .filter((item) => item.type === "learn")
            .map((item) => item.skill.name),
        });
      }

      setIsEditing(false);
      setSuccess("Your profile has been saved successfully!");
    } catch (err) {
      setError(err.message || "Could not save your profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    const teachingSkills = userSkills
      .filter((item) => item.type === "teach")
      .map((item) => item.skill.name);

    const learningSkills = userSkills
      .filter((item) => item.type === "learn")
      .map((item) => item.skill.name);

    setFormData({
      name: user?.name || "",
      email: user?.email || "",
      bio: user?.bio || "",
      location: user?.location || "",
      availability: user?.availability || "",
      skillsOffered: teachingSkills,
      skillsWanted: learningSkills,
    });

    setError("");
    setIsEditing(false);
  };

  if (isLoading) {
    return (
      <AppShell>
        <p className="ui-card-text">Loading your profile...</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <h1 className="page-title">My profile</h1>
      <p className="page-subtitle">
        A little about you helps the right people find you.
      </p>

      {error && <p role="alert" className="ui-card-text">{error}</p>}
      {success && <p role="status" className="ui-card-text">{success}</p>}

      <section className="profile-head">
        <div className="profile-id">
          <div className="profile-avatar">{getInitials(formData.name)}</div>

          <div>
            <h2 className="profile-name">{formData.name || "Your name"}</h2>
            <p className="profile-tag">Skill explorer</p>
            <p className="profile-meta">
              {formData.location || "Location not added yet"}
            </p>
          </div>
        </div>

        {!isEditing && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setError("");
              setSuccess("");
              setIsEditing(true);
            }}
          >
            Edit profile
          </button>
        )}
      </section>

      {!isEditing && (
        <section className="ui-card">
          <h2 className="ui-card-title">
            Welcome to your SkillSwap profile! 💗
          </h2>
          <p className="ui-card-text">
            Your profile is just getting started. Add a bio, location,
            availability and skills to help other members discover you and find
            great skill exchanges.
          </p>
        </section>
      )}

      {isEditing ? (
        <form onSubmit={handleSave}>
          <section className="ui-card">
            <h2 className="ui-card-title">Edit your profile</h2>
            <p className="ui-card-text">
              Update your details and let people know more about you.
            </p>

            <div className="auth-fields">
              <div>
                <label htmlFor="name" className="field-label">
                  Full name
                </label>
                <input
                  id="name"
                  name="name"
                  className="field-input"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <label htmlFor="email" className="field-label">
                  Email address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  className="field-input"
                  value={formData.email}
                  readOnly
                />
                <p className="ui-card-text">
                  Email address cannot currently be changed here.
                </p>
              </div>

              <div>
                <label htmlFor="bio" className="field-label">
                  About me
                </label>
                <textarea
                  id="bio"
                  name="bio"
                  className="field-input"
                  rows={4}
                  placeholder="Tell the community a little about yourself..."
                  value={formData.bio}
                  onChange={handleChange}
                />
              </div>

              <div>
                <label htmlFor="location" className="field-label">
                  Location
                </label>
                <input
                  id="location"
                  name="location"
                  className="field-input"
                  placeholder="e.g. Nairobi"
                  value={formData.location}
                  onChange={handleChange}
                />
              </div>

              <div>
                <label htmlFor="availability" className="field-label">
                  Availability
                </label>
                <input
                  id="availability"
                  name="availability"
                  className="field-input"
                  placeholder="e.g. Weekends and evenings"
                  value={formData.availability}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="profile-column">
              <section>
                <label htmlFor="skillsOffered" className="field-label">
                  Skills I can teach
                </label>
                <input
                  id="skillsOffered"
                  className="field-input"
                  placeholder="e.g. Python, Canva, Excel"
                  value={formData.skillsOffered.join(", ")}
                  onChange={(e) =>
                    handleSkillChange("skillsOffered", e.target.value)
                  }
                />
                <p className="ui-card-text">
                  Separate each skill with a comma. Skills must exist in the
                  SkillSwap skill list.
                </p>
              </section>

              <section>
                <label htmlFor="skillsWanted" className="field-label">
                  Skills I want to learn
                </label>
                <input
                  id="skillsWanted"
                  className="field-input"
                  placeholder="e.g. Graphic design, Photography"
                  value={formData.skillsWanted.join(", ")}
                  onChange={(e) =>
                    handleSkillChange("skillsWanted", e.target.value)
                  }
                />
                <p className="ui-card-text">
                  Separate each skill with a comma. Skills must exist in the
                  SkillSwap skill list.
                </p>
              </section>
            </div>

            <div className="auth-row">
              <button
                type="submit"
                className="btn-primary"
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : "Save changes"}
              </button>

              <button
                type="button"
                className="btn-soft"
                onClick={handleCancel}
                disabled={isSaving}
              >
                Cancel
              </button>
            </div>
          </section>
        </form>
      ) : (
        <div className="profile-grid">
          <section className="ui-card">
            <h2 className="ui-card-title">About me</h2>
            <p className="ui-card-text">
              Your intro to the SkillSwap community.
            </p>

            <p className="info-text">
              {formData.bio ||
                "You haven't added a bio yet. Tell the community a little about yourself!"}
            </p>

            <div className="info-box">
              <p className="info-label">A little more</p>
              <p className="profile-tag">
                {formData.location || "Location not added yet"}
              </p>
              <p className="info-text">{formData.email}</p>
            </div>

            <div className="info-section">
              <p className="info-label">Available to connect</p>
              <p className="info-text">
                {formData.availability ||
                  "Add your availability so members know when they can connect with you."}
              </p>
            </div>
          </section>

          <div className="profile-column">
            <section className="ui-card">
              <h2 className="ui-card-title">Skills I can teach</h2>
              <p className="ui-card-text">Things I'm happy to share.</p>

              {formData.skillsOffered.length > 0 ? (
                formData.skillsOffered.map((skill, index) => (
                  <div key={index} className="skill-row skill-row-teach">
                    <span>{skill}</span>
                    <span className="skill-level skill-level-teach">
                      Confident
                    </span>
                  </div>
                ))
              ) : (
                <p className="ui-card-text">
                  You haven't added any teaching skills yet. Add some to help
                  people discover you.
                </p>
              )}
            </section>

            <section className="ui-card">
              <h2 className="ui-card-title">Skills I want to learn</h2>
              <p className="ui-card-text">Things I'm excited to pick up.</p>

              {formData.skillsWanted.length > 0 ? (
                formData.skillsWanted.map((skill, index) => (
                  <div key={index} className="skill-row skill-row-learn">
                    <span>{skill}</span>
                    <span className="skill-level skill-level-learn">
                      Beginner
                    </span>
                  </div>
                ))
              ) : (
                <p className="ui-card-text">
                  You haven't added any learning goals yet. Tell us what you'd
                  like to learn.
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default Profile;
