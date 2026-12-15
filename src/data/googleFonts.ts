// src/data/googleFonts.ts
import type { FontCategory } from '../types/captions'

export type ExtendedFontCategory = 'gujarati' | 'hindi' | 'english' | 'script' | 'stylish'

export interface GoogleFontEntry {
  label: string
  value: string
  sample: string
  tag: string
  category: FontCategory
  extendedCategory: ExtendedFontCategory
  weights: string
}

const RAW_GOOGLE_FONTS: Array<{
  name: string
  extendedCategory: ExtendedFontCategory
  tag: string
  sample?: string
  weights?: string
}> = [
  // ================= GUJARATI (12) =================
  { name: 'Noto Sans Gujarati', extendedCategory: 'gujarati', tag: 'Gujarati Sans', sample: 'નમસ્તે ગુજરાત' },
  { name: 'Noto Serif Gujarati', extendedCategory: 'gujarati', tag: 'Gujarati Serif', sample: 'નમસ્તે ગુજરાત' },
  { name: 'Hind Vadodara', extendedCategory: 'gujarati', tag: 'Gujarati Clean', sample: 'નમસ્તે ગુજરાત' },
  { name: 'Baloo Bhai 2', extendedCategory: 'gujarati', tag: 'Gujarati Rounded', sample: 'નમસ્તે ગુજરાત' },
  { name: 'Shrikhand', extendedCategory: 'gujarati', tag: 'Gujarati Bold Display', sample: 'નમસ્તે ગુજરાત', weights: '400' },
  { name: 'Rasa', extendedCategory: 'gujarati', tag: 'Gujarati Editorial', sample: 'નમસ્તે ગુજરાત' },
  { name: 'Anek Gujarati', extendedCategory: 'gujarati', tag: 'Gujarati Modern', sample: 'નમસ્તે ગુજરાત' },
  { name: 'Mukta Vaani', extendedCategory: 'gujarati', tag: 'Gujarati Soft', sample: 'નમસ્તે ગુજરાત' },
  { name: 'Farsan', extendedCategory: 'gujarati', tag: 'Gujarati Stylish', sample: 'નમસ્તે ગુજરાત', weights: '400' },
  { name: 'Kumar One', extendedCategory: 'gujarati', tag: 'Gujarati Poster', sample: 'નમસ્તે ગુજરાત', weights: '400' },
  { name: 'Kumar One Outline', extendedCategory: 'gujarati', tag: 'Gujarati Outline', sample: 'નમસ્તે ગુજરાત', weights: '400' },
  { name: 'Mogra', extendedCategory: 'gujarati', tag: 'Gujarati Festive', sample: 'નમસ્તે ગુજરાત', weights: '400' },

  // ================= HINDI / DEVANAGARI (38) =================
  { name: 'Noto Sans Devanagari', extendedCategory: 'hindi', tag: 'Hindi Sans', sample: 'नमस्ते भारत' },
  { name: 'Noto Serif Devanagari', extendedCategory: 'hindi', tag: 'Hindi Serif', sample: 'नमस्ते भारत' },
  { name: 'Hind', extendedCategory: 'hindi', tag: 'Hindi Clean', sample: 'नमस्ते भारत' },
  { name: 'Poppins', extendedCategory: 'hindi', tag: 'Hindi + EN Modern', sample: 'नमस्ते India' },
  { name: 'Teko', extendedCategory: 'hindi', tag: 'Hindi Tall Reels', sample: 'नमस्ते भारत' },
  { name: 'Khand', extendedCategory: 'hindi', tag: 'Hindi Bold', sample: 'नमस्ते भारत' },
  { name: 'Mukta', extendedCategory: 'hindi', tag: 'Hindi Smooth', sample: 'नमस्ते भारत' },
  { name: 'Rozha One', extendedCategory: 'hindi', tag: 'Hindi Cinema', sample: 'नमस्ते भारत', weights: '400' },
  { name: 'Yatra One', extendedCategory: 'hindi', tag: 'Hindi Brush', sample: 'नमस्ते भारत', weights: '400' },
  { name: 'Kalam', extendedCategory: 'hindi', tag: 'Hindi Handwritten', sample: 'नमस्ते भारत' },
  { name: 'Gotu', extendedCategory: 'hindi', tag: 'Hindi Aesthetic', sample: 'नमस्ते भारत', weights: '400' },
  { name: 'Modak', extendedCategory: 'hindi', tag: 'Hindi Chunky', sample: 'नमस्ते भारत', weights: '400' },
  { name: 'Amita', extendedCategory: 'hindi', tag: 'Hindi Calligraphy', sample: 'नमस्ते भारत' },
  { name: 'Arya', extendedCategory: 'hindi', tag: 'Hindi Strong', sample: 'नमस्ते भारत' },
  { name: 'Asar', extendedCategory: 'hindi', tag: 'Hindi Classic', sample: 'नमस्ते भारत', weights: '400' },
  { name: 'Bakbak One', extendedCategory: 'hindi', tag: 'Hindi Viral', sample: 'नमस्ते भारत', weights: '400' },
  { name: 'Biryani', extendedCategory: 'hindi', tag: 'Hindi Heavy', sample: 'नमस्ते भारत' },
  { name: 'Cambay', extendedCategory: 'hindi', tag: 'Hindi Minimal', sample: 'नमस्ते भारत' },
  { name: 'Dekko', extendedCategory: 'hindi', tag: 'Hindi Casual', sample: 'नमस्ते भारत', weights: '400' },
  { name: 'Eczar', extendedCategory: 'hindi', tag: 'Hindi Editorial', sample: 'नमस्ते भारत' },
  { name: 'Glegoo', extendedCategory: 'hindi', tag: 'Hindi Slab', sample: 'नमस्ते भारत' },
  { name: 'Halant', extendedCategory: 'hindi', tag: 'Hindi Book', sample: 'नमस्ते भारत' },
  { name: 'Inknut Antiqua', extendedCategory: 'hindi', tag: 'Hindi Royal', sample: 'नमस्ते भारत' },
  { name: 'Jaldi', extendedCategory: 'hindi', tag: 'Hindi Compact', sample: 'नमस्ते भारत' },
  { name: 'Karma', extendedCategory: 'hindi', tag: 'Hindi Warm', sample: 'नमस्ते भारत' },
  { name: 'Kurale', extendedCategory: 'hindi', tag: 'Hindi Decorative', sample: 'नमस्ते भारत', weights: '400' },
  { name: 'Laila', extendedCategory: 'hindi', tag: 'Hindi Playful', sample: 'नमस्ते भारत' },
  { name: 'Martel', extendedCategory: 'hindi', tag: 'Hindi News', sample: 'नमस्ते भारत' },
  { name: 'Martel Sans', extendedCategory: 'hindi', tag: 'Hindi UI Sans', sample: 'नमस्ते भारत' },
  { name: 'Palanquin', extendedCategory: 'hindi', tag: 'Hindi Clean', sample: 'नमस्ते भारत' },
  { name: 'Palanquin Dark', extendedCategory: 'hindi', tag: 'Hindi Impact', sample: 'नमस्ते भारत' },
  { name: 'Pragati Narrow', extendedCategory: 'hindi', tag: 'Hindi Narrow', sample: 'नमस्ते भारत' },
  { name: 'Rajdhani', extendedCategory: 'hindi', tag: 'Hindi Tech', sample: 'नमस्ते भारत' },
  { name: 'Sahitya', extendedCategory: 'hindi', tag: 'Hindi Poetry', sample: 'नमस्ते भारत' },
  { name: 'Sarala', extendedCategory: 'hindi', tag: 'Hindi Simple', sample: 'नमस्ते भारत' },
  { name: 'Tillana', extendedCategory: 'hindi', tag: 'Hindi Script', sample: 'नमस्ते भारत' },
  { name: 'Anek Devanagari', extendedCategory: 'hindi', tag: 'Hindi Modern', sample: 'नमस्ते भारत' },
  { name: 'Baloo 2', extendedCategory: 'hindi', tag: 'Hindi Rounded', sample: 'नमस्ते भारत' },

  // ================= SCRIPT / HANDWRITTEN (50) =================
  { name: 'Pacifico', extendedCategory: 'script', tag: 'Script Retro', weights: '400' },
  { name: 'Dancing Script', extendedCategory: 'script', tag: 'Script Lyric' },
  { name: 'Great Vibes', extendedCategory: 'script', tag: 'Script Romantic', weights: '400' },
  { name: 'Satisfy', extendedCategory: 'script', tag: 'Script Brush', weights: '400' },
  { name: 'Caveat', extendedCategory: 'script', tag: 'Handwritten Reels' },
  { name: 'Shadows Into Light', extendedCategory: 'script', tag: 'Handwritten Soft', weights: '400' },
  { name: 'Indie Flower', extendedCategory: 'script', tag: 'Handwritten Casual', weights: '400' },
  { name: 'Amatic SC', extendedCategory: 'script', tag: 'Handwritten Tall' },
  { name: 'Sacramento', extendedCategory: 'script', tag: 'Script Thin', weights: '400' },
  { name: 'Courgette', extendedCategory: 'script', tag: 'Script Smooth', weights: '400' },
  { name: 'Kaushan Script', extendedCategory: 'script', tag: 'Script Bold', weights: '400' },
  { name: 'Yellowtail', extendedCategory: 'script', tag: 'Script Vintage', weights: '400' },
  { name: 'Cookie', extendedCategory: 'script', tag: 'Script Sweet', weights: '400' },
  { name: 'Allura', extendedCategory: 'script', tag: 'Script Wedding', weights: '400' },
  { name: 'Alex Brush', extendedCategory: 'script', tag: 'Script Luxury', weights: '400' },
  { name: 'Lobster', extendedCategory: 'script', tag: 'Script Classic', weights: '400' },
  { name: 'Lobster Two', extendedCategory: 'script', tag: 'Script Italic' },
  { name: 'Permanent Marker', extendedCategory: 'script', tag: 'Marker Viral', weights: '400' },
  { name: 'Patrick Hand', extendedCategory: 'script', tag: 'Handwritten Neat', weights: '400' },
  { name: 'Handlee', extendedCategory: 'script', tag: 'Handwritten Diary', weights: '400' },
  { name: 'Homemade Apple', extendedCategory: 'script', tag: 'Handwritten Aesthetic', weights: '400' },
  { name: 'Reenie Beanie', extendedCategory: 'script', tag: 'Handwritten Sketch', weights: '400' },
  { name: 'Rock Salt', extendedCategory: 'script', tag: 'Marker Grunge', weights: '400' },
  { name: 'Architects Daughter', extendedCategory: 'script', tag: 'Handwritten Clean', weights: '400' },
  { name: 'Covered By Your Grace', extendedCategory: 'script', tag: 'Handwritten Lyric', weights: '400' },
  { name: 'Nothing You Could Do', extendedCategory: 'script', tag: 'Handwritten Soft', weights: '400' },
  { name: 'Gloria Hallelujah', extendedCategory: 'script', tag: 'Handwritten Comic', weights: '400' },
  { name: 'Bad Script', extendedCategory: 'script', tag: 'Script Minimal', weights: '400' },
  { name: 'Marck Script', extendedCategory: 'script', tag: 'Script Pen', weights: '400' },
  { name: 'Parisienne', extendedCategory: 'script', tag: 'Script French', weights: '400' },
  { name: 'Tangerine', extendedCategory: 'script', tag: 'Script Elegant' },
  { name: 'Pinyon Script', extendedCategory: 'script', tag: 'Script Royal', weights: '400' },
  { name: 'Mr Dafoe', extendedCategory: 'script', tag: 'Script Neon', weights: '400' },
  { name: 'Damion', extendedCategory: 'script', tag: 'Script Retro', weights: '400' },
  { name: 'Yesteryear', extendedCategory: 'script', tag: 'Script Vintage', weights: '400' },
  { name: 'Niconne', extendedCategory: 'script', tag: 'Script Warm', weights: '400' },
  { name: 'Rochester', extendedCategory: 'script', tag: 'Script Classic', weights: '400' },
  { name: 'Playball', extendedCategory: 'script', tag: 'Script Sport', weights: '400' },
  { name: 'Grand Hotel', extendedCategory: 'script', tag: 'Script Cinema', weights: '400' },
  { name: 'Norican', extendedCategory: 'script', tag: 'Script Bold', weights: '400' },
  { name: 'Herr Von Muellerhoff', extendedCategory: 'script', tag: 'Script Signature', weights: '400' },
  { name: 'Italianno', extendedCategory: 'script', tag: 'Script Romance', weights: '400' },
  { name: 'Petit Formal Script', extendedCategory: 'script', tag: 'Script Formal', weights: '400' },
  { name: 'Arizonia', extendedCategory: 'script', tag: 'Script Flowing', weights: '400' },
  { name: 'Clicker Script', extendedCategory: 'script', tag: 'Script Cute', weights: '400' },
  { name: 'Kristi', extendedCategory: 'script', tag: 'Script Quick', weights: '400' },
  { name: 'La Belle Aurore', extendedCategory: 'script', tag: 'Handwritten Fine', weights: '400' },
  { name: 'Cedarville Cursive', extendedCategory: 'script', tag: 'Handwritten Cursive', weights: '400' },
  { name: 'Zeyada', extendedCategory: 'script', tag: 'Handwritten Loose', weights: '400' },
  { name: 'Qwigley', extendedCategory: 'script', tag: 'Script Brush', weights: '400' },

  // ================= STYLISH / DISPLAY (55) =================
  { name: 'Bebas Neue', extendedCategory: 'stylish', tag: 'Viral Tall', weights: '400' },
  { name: 'Anton', extendedCategory: 'stylish', tag: 'Viral Heavy', weights: '400' },
  { name: 'Oswald', extendedCategory: 'stylish', tag: 'Condensed Bold' },
  { name: 'Playfair Display', extendedCategory: 'stylish', tag: 'Luxury Serif' },
  { name: 'Cinzel', extendedCategory: 'stylish', tag: 'Cinema Title' },
  { name: 'Abril Fatface', extendedCategory: 'stylish', tag: 'Fashion Serif', weights: '400' },
  { name: 'Righteous', extendedCategory: 'stylish', tag: 'Retro Tech', weights: '400' },
  { name: 'Bangers', extendedCategory: 'stylish', tag: 'Comic Pop', weights: '400' },
  { name: 'Alfa Slab One', extendedCategory: 'stylish', tag: 'Heavy Slab', weights: '400' },
  { name: 'Fredoka', extendedCategory: 'stylish', tag: 'Rounded Pop' },
  { name: 'Bungee', extendedCategory: 'stylish', tag: 'Urban Block', weights: '400' },
  { name: 'Press Start 2P', extendedCategory: 'stylish', tag: 'Arcade Pixel', weights: '400' },
  { name: 'Orbitron', extendedCategory: 'stylish', tag: 'Sci-Fi Neon' },
  { name: 'Audiowide', extendedCategory: 'stylish', tag: 'Futuristic', weights: '400' },
  { name: 'Monoton', extendedCategory: 'stylish', tag: 'Neon Outline', weights: '400' },
  { name: 'Black Ops One', extendedCategory: 'stylish', tag: 'Stencil Gaming', weights: '400' },
  { name: 'Russo One', extendedCategory: 'stylish', tag: 'Sports Bold', weights: '400' },
  { name: 'Ultra', extendedCategory: 'stylish', tag: 'Ultra Heavy', weights: '400' },
  { name: 'Fugaz One', extendedCategory: 'stylish', tag: 'Speed Italic', weights: '400' },
  { name: 'Boogaloo', extendedCategory: 'stylish', tag: 'Fun Display', weights: '400' },
  { name: 'Creepster', extendedCategory: 'stylish', tag: 'Horror Display', weights: '400' },
  { name: 'Cinzel Decorative', extendedCategory: 'stylish', tag: 'Royal Title' },
  { name: 'Cormorant Garamond', extendedCategory: 'stylish', tag: 'Poetry Serif' },
  { name: 'Bodoni Moda', extendedCategory: 'stylish', tag: 'Vogue Serif' },
  { name: 'Yeseva One', extendedCategory: 'stylish', tag: 'Editorial Display', weights: '400' },
  { name: 'Prata', extendedCategory: 'stylish', tag: 'Classic Luxury', weights: '400' },
  { name: 'DM Serif Display', extendedCategory: 'stylish', tag: 'Modern Serif', weights: '400' },
  { name: 'Syne', extendedCategory: 'stylish', tag: 'Avant Garde' },
  { name: 'Unbounded', extendedCategory: 'stylish', tag: 'Wide Modern' },
  { name: 'Chakra Petch', extendedCategory: 'stylish', tag: 'Cyber Tech' },
  { name: 'Silkscreen', extendedCategory: 'stylish', tag: 'Pixel Clean' },
  { name: 'VT323', extendedCategory: 'stylish', tag: 'Retro Terminal', weights: '400' },
  { name: 'Special Elite', extendedCategory: 'stylish', tag: 'Typewriter', weights: '400' },
  { name: 'Staatliches', extendedCategory: 'stylish', tag: 'Poster Caps', weights: '400' },
  { name: 'Archivo Black', extendedCategory: 'stylish', tag: 'Punchy Bold', weights: '400' },
  { name: 'Passion One', extendedCategory: 'stylish', tag: 'YouTube Title' },
  { name: 'Lilita One', extendedCategory: 'stylish', tag: 'Bubble Bold', weights: '400' },
  { name: 'Titan One', extendedCategory: 'stylish', tag: 'Thick Pop', weights: '400' },
  { name: 'Luckiest Guy', extendedCategory: 'stylish', tag: 'Cartoon Title', weights: '400' },
  { name: 'Bowlby One SC', extendedCategory: 'stylish', tag: 'Heavy Caps', weights: '400' },
  { name: 'Bungee Shade', extendedCategory: 'stylish', tag: '3D Shadow', weights: '400' },
  { name: 'Rubik Mono One', extendedCategory: 'stylish', tag: 'Chunky Mono', weights: '400' },
  { name: 'Rye', extendedCategory: 'stylish', tag: 'Western Vintage', weights: '400' },
  { name: 'Ewert', extendedCategory: 'stylish', tag: 'Ornate Retro', weights: '400' },
  { name: 'Fascinate', extendedCategory: 'stylish', tag: 'Art Deco', weights: '400' },
  { name: 'Faster One', extendedCategory: 'stylish', tag: 'Racing Motion', weights: '400' },
  { name: 'Wallpoet', extendedCategory: 'stylish', tag: 'Industrial', weights: '400' },
  { name: 'Megrim', extendedCategory: 'stylish', tag: 'Geometric Thin', weights: '400' },
  { name: 'Poiret One', extendedCategory: 'stylish', tag: 'Art Deco Thin', weights: '400' },
  { name: 'Gruppo', extendedCategory: 'stylish', tag: 'Minimal Tech', weights: '400' },
  { name: 'Syncopate', extendedCategory: 'stylish', tag: 'Wide Cinema' },
  { name: 'Michroma', extendedCategory: 'stylish', tag: 'HUD Wide', weights: '400' },
  { name: 'Goldman', extendedCategory: 'stylish', tag: 'Esports Bold' },
  { name: 'Rubik Glitch', extendedCategory: 'stylish', tag: 'Glitch Effect', weights: '400' },
  { name: 'Rubik Bubbles', extendedCategory: 'stylish', tag: 'Bubble Outline', weights: '400' },

  // ================= ENGLISH SANS / SERIF / MONO (55) =================
  { name: 'Inter', extendedCategory: 'english', tag: 'Modern Sans' },
  { name: 'Roboto', extendedCategory: 'english', tag: 'Clean Sans' },
  { name: 'Montserrat', extendedCategory: 'english', tag: 'Creator Sans' },
  { name: 'Open Sans', extendedCategory: 'english', tag: 'Readable Sans' },
  { name: 'Lato', extendedCategory: 'english', tag: 'Smooth Sans' },
  { name: 'Raleway', extendedCategory: 'english', tag: 'Elegant Sans' },
  { name: 'Nunito', extendedCategory: 'english', tag: 'Rounded Sans' },
  { name: 'Ubuntu', extendedCategory: 'english', tag: 'Tech Sans' },
  { name: 'Work Sans', extendedCategory: 'english', tag: 'Clean UI' },
  { name: 'DM Sans', extendedCategory: 'english', tag: 'Minimal Sans' },
  { name: 'Plus Jakarta Sans', extendedCategory: 'english', tag: 'Startup Sans' },
  { name: 'Outfit', extendedCategory: 'english', tag: 'Geometric Sans' },
  { name: 'Manrope', extendedCategory: 'english', tag: 'Sharp Sans' },
  { name: 'Space Grotesk', extendedCategory: 'english', tag: 'Modern Tech' },
  { name: 'Sora', extendedCategory: 'english', tag: 'Futuristic Sans' },
  { name: 'Urbanist', extendedCategory: 'english', tag: 'Reels Clean' },
  { name: 'Figtree', extendedCategory: 'english', tag: 'Friendly Sans' },
  { name: 'Lexend', extendedCategory: 'english', tag: 'High Readability' },
  { name: 'Barlow', extendedCategory: 'english', tag: 'Editorial Sans' },
  { name: 'Barlow Condensed', extendedCategory: 'english', tag: 'Condensed Clean' },
  { name: 'Mulish', extendedCategory: 'english', tag: 'Soft Sans' },
  { name: 'Quicksand', extendedCategory: 'english', tag: 'Soft Rounded' },
  { name: 'Rubik', extendedCategory: 'english', tag: 'Bold Rounded' },
  { name: 'Karla', extendedCategory: 'english', tag: 'Grotesque Sans' },
  { name: 'Josefin Sans', extendedCategory: 'english', tag: 'Vintage Geometric' },
  { name: 'Cabin', extendedCategory: 'english', tag: 'Humanist Sans' },
  { name: 'Titillium Web', extendedCategory: 'english', tag: 'Sharp Tech' },
  { name: 'Exo 2', extendedCategory: 'english', tag: 'Dynamic Sans' },
  { name: 'Kanit', extendedCategory: 'english', tag: 'Bold Modern' },
  { name: 'Prompt', extendedCategory: 'english', tag: 'Wide Sans' },
  { name: 'Heebo', extendedCategory: 'english', tag: 'Clean Neutral' },
  { name: 'IBM Plex Sans', extendedCategory: 'english', tag: 'Pro Corporate' },
  { name: 'Source Sans 3', extendedCategory: 'english', tag: 'Subtitle Classic' },
  { name: 'Fira Sans', extendedCategory: 'english', tag: 'Crisp Sans' },
  { name: 'PT Sans', extendedCategory: 'english', tag: 'Broadcast Sans' },
  { name: 'Merriweather', extendedCategory: 'english', tag: 'Editorial Serif' },
  { name: 'Lora', extendedCategory: 'english', tag: 'Story Serif' },
  { name: 'PT Serif', extendedCategory: 'english', tag: 'Classic Serif' },
  { name: 'Libre Baskerville', extendedCategory: 'english', tag: 'Book Serif' },
  { name: 'Bitter', extendedCategory: 'english', tag: 'Slab Serif' },
  { name: 'Crimson Text', extendedCategory: 'english', tag: 'Novel Serif' },
  { name: 'EB Garamond', extendedCategory: 'english', tag: 'Cinema Serif' },
  { name: 'Spectral', extendedCategory: 'english', tag: 'Clean Serif' },
  { name: 'Vollkorn', extendedCategory: 'english', tag: 'Warm Serif' },
  { name: 'Alegreya', extendedCategory: 'english', tag: 'Literary Serif' },
  { name: 'Arvo', extendedCategory: 'english', tag: 'Geometric Slab' },
  { name: 'Roboto Slab', extendedCategory: 'english', tag: 'Modern Slab' },
  { name: 'Roboto Condensed', extendedCategory: 'english', tag: 'Compact Subtitle' },
  { name: 'Roboto Mono', extendedCategory: 'english', tag: 'Clean Mono' },
  { name: 'JetBrains Mono', extendedCategory: 'english', tag: 'Dev Mono' },
  { name: 'Fira Code', extendedCategory: 'english', tag: 'Code Mono' },
  { name: 'Source Code Pro', extendedCategory: 'english', tag: 'Terminal Mono' },
  { name: 'Space Mono', extendedCategory: 'english', tag: 'Retro Mono' },
  { name: 'Noto Sans', extendedCategory: 'english', tag: 'Universal Sans' },
  { name: 'Red Hat Display', extendedCategory: 'english', tag: 'Display Sans' },
]

function mapToExistingCategory(cat: ExtendedFontCategory): FontCategory {
  return cat === 'script' ? 'stylish' : cat
}

export const GOOGLE_FONTS_CATALOG: GoogleFontEntry[] = RAW_GOOGLE_FONTS.map((f) => ({
  label: f.name,
  value: `"${f.name}", sans-serif`,
  sample: f.sample || f.name,
  tag: f.tag,
  category: mapToExistingCategory(f.extendedCategory),
  extendedCategory: f.extendedCategory,
  weights: f.weights || '400;600;700;800',
}))

const loadedFontFamilies = new Set<string>()

/**
 * Extracts primary family name from a CSS font-family string like `"Montserrat", sans-serif`
 */
export function extractFontFamilyName(fontFamilyOrName: string): string {
  return fontFamilyOrName.split(',')[0].replace(/["']/g, '').trim()
}

/**
 * Dynamically injects a Google Fonts CDN <link> into <head> on demand
 * so only fonts selected/viewed by the user are downloaded.
 */
export function loadGoogleFont(fontFamilyOrName: string, weights?: string): void {
  if (typeof document === 'undefined') return
  const family = extractFontFamilyName(fontFamilyOrName)
  if (!family || loadedFontFamilies.has(family)) return

  const meta = GOOGLE_FONTS_CATALOG.find(
    (f) => f.label.toLowerCase() === family.toLowerCase()
  )
  const wght = weights || meta?.weights || '400;600;700;800'
  const encodedFamily = encodeURIComponent(family).replace(/%20/g, '+')
  const href = `https://fonts.googleapis.com/css2?family=${encodedFamily}:wght@${wght}&display=swap`

  const existing = document.querySelector<HTMLLinkElement>(
    `link[data-signature-gfont="${family}"]`
  )
  if (existing) {
    loadedFontFamilies.add(family)
    return
  }

  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = href
  link.dataset.signatureGfont = family
  document.head.appendChild(link)
  loadedFontFamilies.add(family)
}

export function preloadGoogleFonts(fontNames: string[]): void {
  fontNames.forEach((name) => loadGoogleFont(name))
}