import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "./index.js";
import { classifyStory } from "../services/classification.js";
import { pickPrompt } from "../services/prompts.js";

const demoOwnerId = "11111111-1111-4111-8111-111111111111";
const adminUserId = "11111111-1111-4111-8111-111111111112";
const privateTreeId = "22222222-2222-4222-8222-222222222222";

const featuredTrees = [
  {
    id: "33333333-3333-4333-8333-333333333331",
    name: "Wangari Maathai",
    role: "Environmental leader",
    bio: "A public showcase tree centered on courage, service, and ecological stewardship.",
    species: "jacaranda",
  },
  {
    id: "33333333-3333-4333-8333-333333333332",
    name: "Nelson Mandela",
    role: "Statesman",
    bio: "A public showcase tree about dignity, sacrifice, and reconciliation.",
    species: "baobab",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    name: "Mekatilili wa Menza",
    role: "Resistance leader",
    bio: "A public showcase tree about cultural memory, courage, and organizing.",
    species: "acacia",
  },
  {
    id: "33333333-3333-4333-8333-333333333334",
    name: "Binyavanga Wainaina",
    role: "Writer",
    bio: "A public showcase tree about story, identity, and creative conviction.",
    species: "jacaranda",
  },
  {
    id: "33333333-3333-4333-8333-333333333335",
    name: "Eliud Kipchoge",
    role: "Athlete",
    bio: "A public showcase tree about discipline, focus, and human possibility.",
    species: "acacia",
  },
  {
    id: "33333333-3333-4333-8333-333333333336",
    name: "Miriam Makeba",
    role: "Singer",
    bio: "A public showcase tree about art, exile, and voice as witness.",
    species: "baobab",
  },
] as const;

const categoryNarratives = {
  Childhood: [
    "I grew up in a home where dawn started with sweeping the compound and listening for birds before school.",
    "As a child I learned patience by walking long roads with cousins and turning the journey into song.",
    "My earliest memory is of red soil on bare feet and elders telling stories under the evening sky.",
    "School felt like a doorway, but the real classroom was the village where every older person corrected you with love.",
  ],
  Career: [
    "Work taught me discipline before it taught me status, and I carried that lesson into every season after.",
    "I remember the first salary I earned because it felt less like money and more like proof that effort could change a family.",
    "Building something useful with other people always mattered to me more than titles ever did.",
    "The hardest jobs formed my backbone because they asked for consistency when no applause was coming.",
  ],
  Faith: [
    "Faith became real to me in hard seasons, when prayer was less performance and more oxygen.",
    "I learned that conviction is quiet most days and strongest when nobody is watching.",
    "What steadied me was the belief that dignity is not given by success and cannot be taken by failure.",
    "The songs we sang in worship stayed with me long after the buildings and ceremonies were gone.",
  ],
  Community: [
    "Community showed up in ordinary ways, like neighbours arriving before they were asked and staying after the work was done.",
    "I learned that belonging is built by small acts repeated over years, not by speeches.",
    "Some of my proudest moments came from serving where no camera would ever notice.",
    "A healthy community makes room for grief, laughter, correction, and celebration all in the same week.",
  ],
  Hobbies: [
    "Music and laughter always returned me to myself when life became too heavy.",
    "I loved long walks because they gave my thoughts time to untangle and settle.",
    "Gardening taught me to trust slow growth and hidden work.",
    "Traveling even short distances reminded me that joy can be local and still feel expansive.",
  ],
  Legacy: [
    "What I wanted most was not to be praised, but to leave people stronger than I found them.",
    "Legacy is what remains in the habits and courage of the people you poured into.",
    "I hope my family remembers that I tried to be generous with both words and time.",
    "The best outcomes of my life were not possessions but people who felt seen, guided, and loved.",
  ],
  Family: [
    "Family taught me service because love becomes real when it learns the shape of responsibility.",
    "Some of my happiest memories are simple meals, crowded rooms, and the sound of everyone talking at once.",
    "Raising children made me understand both sacrifice and tenderness more deeply.",
    "I learned that being present matters more than perfect answers when family is hurting.",
  ],
  Wisdom: [
    "The lesson I return to most is that character is built long before the moment it is tested.",
    "I would tell the next generation to move with courage, but not so fast that they lose tenderness.",
    "Peace often arrived when I stopped trying to control outcomes and focused on how I treated people.",
    "What matters in the end is not whether life was easy, but whether your presence became a shelter for others.",
  ],
} satisfies Record<string, string[]>;

async function run() {
  const passwordHash = await bcrypt.hash("Demo123456", 12);
  const adminPasswordHash = await bcrypt.hash("Admin123456", 12);
  await db.query("BEGIN");

  try {
    await db.query(`
      TRUNCATE TABLE
        ai_prompts,
        prompt_bank,
        generated_media,
        generation_usage,
        payments,
        tree_contributors,
        streaks,
        stories,
        trees,
        auth_audit_logs,
        refresh_tokens,
        profiles
      RESTART IDENTITY CASCADE
    `);

    await db.query(
      `INSERT INTO profiles (
         id, email, password_hash, full_name, subscription_status, subscription_plan,
         subscription_expires_at, is_demo_unlocked, country_code, timezone_offset, ai_visual_consent, currency
       )
       VALUES ($1, $2, $3, $4, 'active', 'annual', NOW() + INTERVAL '365 days', FALSE, 'KE', 3, FALSE, 'KES')`,
      [demoOwnerId, "demo@familyforest.app", passwordHash, "Demo Owner"],
    );

    await db.query(
      `INSERT INTO profiles (
         id, email, password_hash, full_name, subscription_status, subscription_plan,
         subscription_expires_at, country_code, timezone_offset, ai_visual_consent, currency, notification_prefs
       )
       VALUES (
         $1, $2, $3, $4, 'active', 'annual', NOW() + INTERVAL '365 days', 'KE', 3, TRUE, 'KES',
         '{"daily_watering": true, "streak_warning": true, "family_activity": true, "milestones": true}'::jsonb
       )`,
      [adminUserId, "admin@familyforest.app", adminPasswordHash, "Family Forest Admin"],
    );

    await db.query(
      `INSERT INTO prompt_bank (question_text, archive_category, tree_part, language)
       VALUES
         ('What smell or sound takes you straight back to childhood?', 'Childhood', 'roots', 'en'),
         ('Tell me about a day at work that changed how you saw yourself.', 'Career', 'trunk', 'en'),
         ('What belief carried you through your hardest season?', 'Faith', 'crown', 'en'),
         ('Who in your community shaped you, and how?', 'Community', 'bark', 'en'),
         ('What simple joy always brought you back to yourself?', 'Hobbies', 'leaves', 'en'),
         ('What do you hope your family remembers most clearly about you?', 'Legacy', 'fruits', 'en'),
         ('What family moment would you replay forever if you could?', 'Family', 'branches', 'en'),
         ('What lesson took you the longest to learn, but never left you?', 'Wisdom', 'crown', 'en')`,
    );

    await db.query(
      `INSERT INTO trees (
         id, owner_id, subject_name, subject_nickname, subject_birth_country, subject_current_country,
         subject_is_living, tree_mode, tree_species, is_public, is_featured, figure_role, figure_bio
       )
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, 'biography', 'baobab', FALSE, FALSE, $7, $8)`,
      [privateTreeId, demoOwnerId, "Babu Kamau", "Babu", "Kenya", "Kenya", "Family Elder", "A warm, wise family tree used as the main investor demo experience."],
    );

    for (const tree of featuredTrees) {
      await db.query(
        `INSERT INTO trees (
           id, owner_id, subject_name, subject_birth_country, subject_current_country,
           subject_is_living, tree_mode, tree_species, is_public, is_featured, figure_role, figure_bio
         )
         VALUES ($1, $2, $3, 'Kenya', 'Kenya', FALSE, 'biography', $4, TRUE, TRUE, $5, $6)`,
        [tree.id, demoOwnerId, tree.name, tree.species, tree.role, tree.bio],
      );
    }

    const orderedCategories = Object.entries(categoryNarratives) as Array<[keyof typeof categoryNarratives, string[]]>;

    for (const [category, narratives] of orderedCategories) {
      for (const narrative of narratives) {
        const classification = await classifyStory({ text: narrative, questionTag: category });
        await db.query(
          `INSERT INTO stories (
             id, tree_id, contributor_id, title, content_text, content_type, tree_part, archive_category,
             processing_status, is_shadow, is_approved, memory_date
           )
           VALUES ($1, $2, $3, $4, $5, 'text', $6, $7, 'complete', FALSE, TRUE, CURRENT_DATE - (($8::int + 1) * INTERVAL '30 days'))`,
          [
            randomUUID(),
            privateTreeId,
            demoOwnerId,
            `${category} memory`,
            narrative,
            classification.treePart,
            classification.archiveCategory,
            narratives.indexOf(narrative),
          ],
        );
      }
    }

    for (const tree of featuredTrees) {
      const lines = categoryNarratives.Legacy.slice(0, 2).concat(categoryNarratives.Wisdom.slice(0, 1));
      for (const line of lines) {
        const classification = await classifyStory({ text: line });
        await db.query(
          `INSERT INTO stories (
             id, tree_id, contributor_id, title, content_text, content_type, tree_part, archive_category,
             processing_status, is_shadow, is_approved
           )
           VALUES ($1, $2, $3, $4, $5, 'text', $6, $7, 'complete', FALSE, TRUE)`,
          [randomUUID(), tree.id, demoOwnerId, `${tree.name} memory`, line, classification.treePart, classification.archiveCategory],
        );
      }

      await db.query(
        `INSERT INTO generated_media (
           id, tree_id, created_by, type, title, chapter, length, duration, file_url, thumbnail_url, privacy, status
         )
         VALUES
           ($1, $2, $3, 'audio', $4, 'Legacy', 'short', '03:12', $5, $6, 'public', 'completed'),
           ($7, $2, $3, 'video', $8, 'Wisdom', 'short', '01:24', $9, $6, 'public', 'completed')`,
        [
          randomUUID(),
          tree.id,
          demoOwnerId,
          `${tree.name} audiobook`,
          "https://samplelib.com/lib/preview/mp3/sample-3s.mp3",
          "http://localhost:4000/assets/media/demo-thumb.png",
          randomUUID(),
          `${tree.name} memory film`,
          "https://samplelib.com/lib/preview/mp4/sample-5s.mp4",
        ],
      );
    }

    await db.query(
      `INSERT INTO ai_prompts (id, tree_id, question_text, archive_category, tree_part_target)
       VALUES ($1, $2, $3, 'Hobbies', 'leaves')`,
      [randomUUID(), privateTreeId, pickPrompt("Hobbies")],
    );

    await db.query(
      `INSERT INTO streaks (tree_id, user_id, current_streak_days, longest_streak_days, last_watered_at, total_waterings)
       VALUES ($1, $2, 6, 12, NOW(), 18)`,
      [privateTreeId, demoOwnerId],
    );

    await db.query("COMMIT");
    console.log("Seeded Family Forest demo data.");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    await db.end();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
