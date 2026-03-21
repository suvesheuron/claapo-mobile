import type { VendorType } from '../types/models';

export const ORGANIZATION_COMPANY_TYPES = [
  'Agency',
  'Agency & Production House',
  'Line Production',
  'Production House',
] as const;

// Backend stores this as a free-form string; we constrain UI to these options for consistency.
export const INDIVIDUAL_GENRES = [
  'Action',
  'Adventure',
  'Beauty',
  'Comedy',
  'Drama',
  'Fantasy',
  'Fashion',
  'Historical',
  'Horror',
  'Noir',
  'Romance',
  'Science Fiction',
] as const;

// IndividualProfile.skills is a string[] (backend normalizes to uppercase).
export const INDIVIDUAL_SKILL_ROLES = [
  'AC Attendant',
  'Art Director',
  'Assistant Art Director',
  'Assistant Editor',
  'Best Boy Electric',
  'Boom Operator',
  'Camera Operator',
  'Casting Assistant',
  'Casting Director',
  'Colorist',
  'Composer',
  'Costume Designer',
  'Costume Stylist',
  'Costume Stylist Assistant',
  'DIT',
  'Director',
  "Director's Assistant",
  'Director of Photography',
  'Dolly Grip',
  'Dressman',
  'Editor',
  'Electrician',
  'Executive Producer',
  'First AC',
  'First AD',
  'Food Stylist',
  'Food Stylist Assistant',
  'Gaffer',
  'Generator Operator',
  'Grip',
  'Hair Stylist',
  'Head Spot Boy',
  'Jimy Jib',
  'Key Grip',
  'Line Producer',
  'Location Manager',
  'Make-up Artist',
  'Music Supervisor',
  'Office PA',
  'Photographer',
  'Post Production Supervisor',
  'Production Accountant',
  'Production Assistant',
  'Production Designer',
  'Production Manager',
  'Producer',
  'Prop Master',
  'Screenplay Writer',
  'Script Supervisor',
  'Second AC',
  'Second AD',
  'Second Second AD',
  'Set Dresser',
  'SFX Supervisor',
  'Shopper',
  'Sound Assistant',
  'Sound Designer',
  'Sound Mixer',
  'Special Effects Make Up Assistant',
  'Spot Boy',
  'Steadycam',
  'Still Photographer',
  'Storyboard Artist',
  'Stunt Coordinator',
  'Stunt Performer',
  'Tailor',
  'Vanity Van Attendant',
  'VFX Artist',
  'VFX Supervisor',
  'Walkie Attendant',
] as const;

// UI categories for vendors.
export const VENDOR_CATEGORY_OPTIONS = [
  'Art Props Rental',
  'Camera',
  'Catering',
  'Costume Rental',
  'Drive',
  'Generator',
  'Grips',
  'Lights',
  'Location',
  'Rental Vehicles',
  'Set Facility',
  'Tarafa',
  'Transport',
  'Vanity',
] as const;

export const VENDOR_CATEGORY_TO_BACKEND_VENDOR_TYPE: Record<
  (typeof VENDOR_CATEGORY_OPTIONS)[number],
  VendorType
> = {
  'Art Props Rental': 'equipment',
  Camera: 'equipment',
  Catering: 'catering',
  'Costume Rental': 'equipment',
  Drive: 'equipment',
  Generator: 'equipment',
  Grips: 'equipment',
  Lights: 'lighting',
  Location: 'equipment',
  'Rental Vehicles': 'transport',
  'Set Facility': 'equipment',
  Tarafa: 'equipment',
  Transport: 'transport',
  Vanity: 'equipment',
};

export const BACKEND_VENDOR_TYPE_TO_DEFAULT_CATEGORY: Record<VendorType, string> = {
  all: 'Location',
  catering: 'Catering',
  equipment: 'Camera',
  lighting: 'Lights',
  transport: 'Transport',
};

export function normalizeSkill(skill: string) {
  return skill.trim().toUpperCase();
}

export function getSkillDisplay(normalizedSkill: string): string {
  const n = normalizeSkill(normalizedSkill);
  return (
    INDIVIDUAL_SKILL_ROLES.find((s) => normalizeSkill(s) === n) ??
    normalizedSkill.trim()
  );
}