import {
  Activity,
  Apple,
  Armchair,
  Beef,
  Bike,
  BookOpen,
  Briefcase,
  Building2,
  CakeSlice,
  CalendarClock,
  Camera,
  Car,
  ChefHat,
  Code2,
  Coffee,
  Compass,
  CupSoda,
  Dumbbell,
  EggFried,
  Film,
  Footprints,
  GlassWater,
  GraduationCap,
  Headphones,
  HeartPulse,
  Home,
  Laptop,
  Layers,
  Monitor,
  Moon,
  Music,
  Navigation,
  Pencil,
  Phone,
  Pill,
  Pizza,
  Plane,
  Salad,
  Sandwich,
  ShoppingBag,
  Smartphone,
  Soup,
  Stethoscope,
  Sun,
  Sunrise,
  Sunset,
  Timer,
  TrainFront,
  Users,
  Utensils,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';

interface CategoryIconProps {
  iconKey: string;
  className?: string;
  color?: string;
  strokeWidth?: number;
}

export function CategoryIcon({
  iconKey,
  className = 'w-4 h-4',
  color,
  strokeWidth = 1.65,
}: CategoryIconProps) {
  const props = {
    className,
    strokeWidth,
    style: color ? { color } : undefined,
    'aria-hidden': true as const,
  };

  switch (iconKey) {
    case 'utensils':
      return <Utensils {...props} />;
    case 'utensils-crossed':
      return <UtensilsCrossed {...props} />;
    case 'egg-fried':
      return <EggFried {...props} />;
    case 'soup':
      return <Soup {...props} />;
    case 'sandwich':
      return <Sandwich {...props} />;
    case 'beef':
      return <Beef {...props} />;
    case 'salad':
      return <Salad {...props} />;
    case 'pizza':
      return <Pizza {...props} />;
    case 'coffee':
      return <Coffee {...props} />;
    case 'cup-soda':
      return <CupSoda {...props} />;
    case 'glass-water':
      return <GlassWater {...props} />;
    case 'apple':
      return <Apple {...props} />;
    case 'cake-slice':
      return <CakeSlice {...props} />;
    case 'chef-hat':
      return <ChefHat {...props} />;
    case 'armchair':
      return <Armchair {...props} />;
    case 'timer':
      return <Timer {...props} />;
    case 'sun':
      return <Sun {...props} />;
    case 'sunrise':
      return <Sunrise {...props} />;
    case 'sunset':
      return <Sunset {...props} />;
    case 'moon':
      return <Moon {...props} />;
    case 'book-open':
      return <BookOpen {...props} />;
    case 'graduation-cap':
      return <GraduationCap {...props} />;
    case 'briefcase':
      return <Briefcase {...props} />;
    case 'building-2':
      return <Building2 {...props} />;
    case 'laptop':
      return <Laptop {...props} />;
    case 'monitor':
      return <Monitor {...props} />;
    case 'smartphone':
      return <Smartphone {...props} />;
    case 'code':
      return <Code2 {...props} />;
    case 'activity':
      return <Activity {...props} />;
    case 'dumbbell':
      return <Dumbbell {...props} />;
    case 'bike':
      return <Bike {...props} />;
    case 'footprints':
      return <Footprints {...props} />;
    case 'users':
      return <Users {...props} />;
    case 'phone':
      return <Phone {...props} />;
    case 'compass':
      return <Compass {...props} />;
    case 'headphones':
      return <Headphones {...props} />;
    case 'home':
      return <Home {...props} />;
    case 'car':
      return <Car {...props} />;
    case 'train-front':
      return <TrainFront {...props} />;
    case 'plane':
      return <Plane {...props} />;
    case 'navigation':
      return <Navigation {...props} />;
    case 'heart-pulse':
      return <HeartPulse {...props} />;
    case 'stethoscope':
      return <Stethoscope {...props} />;
    case 'pill':
      return <Pill {...props} />;
    case 'wallet':
      return <Wallet {...props} />;
    case 'shopping-bag':
      return <ShoppingBag {...props} />;
    case 'calendar-clock':
      return <CalendarClock {...props} />;
    case 'film':
      return <Film {...props} />;
    case 'camera':
      return <Camera {...props} />;
    case 'pencil':
      return <Pencil {...props} />;
    case 'music':
      return <Music {...props} />;
    default:
      return <Layers {...props} />;
  }
}
