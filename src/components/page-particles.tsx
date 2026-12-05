import ParticleField from "@/components/motion/particle-field";

/* The hero's particle field, set behind the top of an inner page. With
   `logo` (the default), the club's shield forms from dashes on the right, on
   wide screens only. A page whose opening already fills the right side
   (Events, with its numbers) turns it off. The field fades out downwards, so
   it frames the title without running behind the reading content. Place it
   first inside a `.page-opening`. */
export default function PageParticles({
  logo = true,
  quietRadius = 0,
}: {
  logo?: boolean;
  /* Clears the field's centre (a fraction of the box's shorter side), for an
     opening that puts text there, like the numbers on Events. */
  quietRadius?: number;
}) {
  return (
    <div className="page-particles" aria-hidden="true">
      <ParticleField originX={0.8} originY={0.4} logo={logo} quietRadius={quietRadius} />
    </div>
  );
}
