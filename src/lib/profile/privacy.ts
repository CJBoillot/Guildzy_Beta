import type { Profile } from "./types";

/**
 * The one place that decides what a viewer may see. The owner sees
 * everything. For anyone else, a hidden field is removed here, on the server,
 * so it never reaches the browser.
 *
 * Always visible: display name, handle, the main character, completeness.
 * Never visible to others: the list of hidden fields.
 */
export function canSee(
  viewerId: string,
  owner: Pick<Profile, "id" | "hidden">,
  field: string,
): boolean {
  if (viewerId === owner.id) return true;
  return !owner.hidden.includes(field);
}

export function visibleTo(viewerId: string, profile: Profile): Profile {
  if (viewerId === profile.id) return profile;
  const see = (field: string) => canSee(viewerId, profile, field);
  return {
    ...profile,
    hidden: [],
    ageBracket: see("age_bracket") ? profile.ageBracket : null,
    gender: see("gender") ? profile.gender : null,
    style: see("play_style") ? profile.style : null,
    bio: see("bio") ? profile.bio : null,
    pronouns: see("pronouns") ? profile.pronouns : null,
    voice: see("voice") ? profile.voice : null,
    discord: see("discord") ? profile.discord : null,
    country: see("location") ? profile.country : null,
    state: see("location") ? profile.state : null,
    postalCode: null,
    games: profile.games.map((g) => {
      const details = { ...g.details };
      if (!see("region")) delete details.region;
      return {
        ...g,
        details,
        experience: see("experience") ? g.experience : null,
        lookingFor: see("looking_for") ? g.lookingFor : [],
      };
    }),
    characters: see("alts")
      ? profile.characters
      : profile.characters.filter((c) => c.isMain),
  };
}
