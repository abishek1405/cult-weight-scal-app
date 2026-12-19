import type { ActivityLevel, FitnessGoal, Sex, UserProfile } from '../../types';
import { makeId } from '../../utils/id';
import { rows, run } from './db';

interface ProfileRow {
  id: string;
  name: string;
  sex: Sex;
  birth_date: number;
  height_cm: number;
  activity_level: ActivityLevel;
  goal: FitnessGoal | null;
  goal_weight_kg: number | null;
  photo_uri: string | null;
  created_at: number;
  updated_at: number;
}

const toProfile = (r: ProfileRow): UserProfile => ({
  id: r.id,
  name: r.name,
  sex: r.sex,
  birthDate: r.birth_date,
  heightCm: r.height_cm,
  activityLevel: r.activity_level,
  goal: r.goal,
  goalWeightKg: r.goal_weight_kg,
  photoUri: r.photo_uri,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function listProfiles(): Promise<UserProfile[]> {
  const res = await run('SELECT * FROM profiles ORDER BY created_at ASC;');
  return rows<ProfileRow>(res).map(toProfile);
}

export async function getProfile(id: string): Promise<UserProfile | null> {
  const res = await run('SELECT * FROM profiles WHERE id = ?;', [id]);
  const list = rows<ProfileRow>(res);
  return list.length ? toProfile(list[0]) : null;
}

export type ProfileDraft = Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt'>;

export async function createProfile(draft: ProfileDraft): Promise<UserProfile> {
  const now = Date.now();
  const profile: UserProfile = { ...draft, id: makeId('usr'), createdAt: now, updatedAt: now };
  await run(
    `INSERT INTO profiles
       (id, name, sex, birth_date, height_cm, activity_level, goal, goal_weight_kg, photo_uri, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?);`,
    [
      profile.id, profile.name, profile.sex, profile.birthDate, profile.heightCm,
      profile.activityLevel, profile.goal, profile.goalWeightKg, profile.photoUri,
      profile.createdAt, profile.updatedAt,
    ],
  );
  return profile;
}

export async function updateProfile(
  id: string,
  patch: Partial<ProfileDraft>,
): Promise<UserProfile | null> {
  const existing = await getProfile(id);
  if (!existing) return null;
  const merged: UserProfile = { ...existing, ...patch, updatedAt: Date.now() };
  await run(
    `UPDATE profiles SET
       name = ?, sex = ?, birth_date = ?, height_cm = ?, activity_level = ?,
       goal = ?, goal_weight_kg = ?, photo_uri = ?, updated_at = ?
     WHERE id = ?;`,
    [
      merged.name, merged.sex, merged.birthDate, merged.heightCm, merged.activityLevel,
      merged.goal, merged.goalWeightKg, merged.photoUri, merged.updatedAt, id,
    ],
  );
  return merged;
}

export async function deleteProfile(id: string): Promise<void> {
  await run('DELETE FROM profiles WHERE id = ?;', [id]);
}
