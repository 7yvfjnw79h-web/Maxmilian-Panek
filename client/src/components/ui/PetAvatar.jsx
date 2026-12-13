import { Dog, Cat, Rabbit } from 'lucide-react';

const ICON = { dog: Dog, cat: Cat, other: Rabbit };
const BG = { dog: 'bg-sage-100 text-sage-700', cat: 'bg-lav-100 text-lav-600', other: 'bg-honey-100 text-honey-600' };

export function PetAvatar({ pet, size = 'md', className = '' }) {
  const s = { xs: 'size-7 rounded-lg', sm: 'size-10 rounded-xl', md: 'size-14 rounded-2xl', lg: 'size-20 rounded-3xl', xl: 'size-28 rounded-[2rem]' }[size];
  const icon = { xs: 'size-3.5', sm: 'size-5', md: 'size-6', lg: 'size-8', xl: 'size-11' }[size];
  const Icon = ICON[pet?.species] || Rabbit;
  if (pet?.photoUrl) {
    return <img src={pet.photoUrl} alt={pet.name ? `${pet.name}` : ''} className={`${s} object-cover shrink-0 bg-cream-200 ${className}`} loading="lazy" />;
  }
  return (
    <div className={`${s} ${BG[pet?.species] || BG.other} grid place-items-center shrink-0 ${className}`} aria-hidden>
      <Icon className={icon} strokeWidth={1.6} />
    </div>
  );
}
