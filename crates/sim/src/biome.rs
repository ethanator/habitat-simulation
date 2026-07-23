use glam::Vec3;

use crate::rng::Rng;

const FOREST_ZONE_COUNT: usize = 3;
const ROCKY_ZONE_COUNT: usize = 2;
const ZONE_RADIUS_MIN: f32 = 8.0;
const ZONE_RADIUS_MAX: f32 = 16.0;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Biome {
    Grassland,
    Forest,
    Rocky,
}

impl Biome {
    pub fn as_u8(self) -> u8 {
        match self {
            Biome::Grassland => 0,
            Biome::Forest => 1,
            Biome::Rocky => 2,
        }
    }

    /// Applied to both wander and urgent movement speed.
    pub fn move_speed_multiplier(self) -> f32 {
        match self {
            Biome::Grassland => 1.0,
            Biome::Forest => 0.85,
            Biome::Rocky => 0.8,
        }
    }

    /// Applied to vision/detection range — dense cover shortens sightlines for whoever stands
    /// in it, both hunter and hunted, producing a refuge effect without a two-position lookup.
    pub fn vision_multiplier(self) -> f32 {
        match self {
            Biome::Grassland => 1.0,
            Biome::Forest => 0.75,
            Biome::Rocky => 1.0,
        }
    }

    pub fn plant_growth_multiplier(self) -> f32 {
        match self {
            Biome::Grassland => 1.15,
            Biome::Forest => 0.75,
            Biome::Rocky => 0.4,
        }
    }
}

pub struct BiomeZone {
    pub biome: Biome,
    pub center: Vec3,
    pub radius: f32,
}

/// Static set of circular biome zones generated once per world seed. A handful of zones is
/// enough at this habitat's scale and avoids the bulk per-cell export buffer a full grid would need.
pub struct BiomeMap {
    pub zones: Vec<BiomeZone>,
}

impl BiomeMap {
    pub fn generate(rng: &mut Rng, half_extent: f32) -> Self {
        let mut zones = Vec::with_capacity(FOREST_ZONE_COUNT + ROCKY_ZONE_COUNT);
        for _ in 0..FOREST_ZONE_COUNT {
            zones.push(random_zone(rng, half_extent, Biome::Forest));
        }
        for _ in 0..ROCKY_ZONE_COUNT {
            zones.push(random_zone(rng, half_extent, Biome::Rocky));
        }
        Self { zones }
    }

    /// The first zone containing `pos` wins; points outside every zone default to Grassland.
    pub fn biome_at(&self, pos: Vec3) -> Biome {
        for zone in &self.zones {
            if pos.distance_squared(zone.center) <= zone.radius * zone.radius {
                return zone.biome;
            }
        }
        Biome::Grassland
    }
}

fn random_zone(rng: &mut Rng, half_extent: f32, biome: Biome) -> BiomeZone {
    BiomeZone {
        biome,
        center: Vec3::new(
            rng.range_f32(-half_extent, half_extent),
            0.0,
            rng.range_f32(-half_extent, half_extent),
        ),
        radius: rng.range_f32(ZONE_RADIUS_MIN, ZONE_RADIUS_MAX),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn multipliers_rank_grassland_fastest_and_richest() {
        assert!(Biome::Grassland.move_speed_multiplier() > Biome::Forest.move_speed_multiplier());
        assert!(Biome::Grassland.move_speed_multiplier() > Biome::Rocky.move_speed_multiplier());
        assert!(Biome::Grassland.plant_growth_multiplier() > Biome::Forest.plant_growth_multiplier());
        assert!(Biome::Grassland.plant_growth_multiplier() > Biome::Rocky.plant_growth_multiplier());
        assert!(Biome::Forest.vision_multiplier() < Biome::Grassland.vision_multiplier());
        assert_eq!(Biome::Rocky.vision_multiplier(), Biome::Grassland.vision_multiplier());
    }

    #[test]
    fn biome_at_matches_zone_containment() {
        let map = BiomeMap {
            zones: vec![BiomeZone {
                biome: Biome::Forest,
                center: Vec3::new(10.0, 0.0, 10.0),
                radius: 5.0,
            }],
        };

        assert_eq!(map.biome_at(Vec3::new(10.0, 0.0, 10.0)), Biome::Forest);
        assert_eq!(map.biome_at(Vec3::new(14.0, 0.0, 10.0)), Biome::Forest); // inside radius
        assert_eq!(map.biome_at(Vec3::new(20.0, 0.0, 20.0)), Biome::Grassland);
    }

    #[test]
    fn generate_produces_expected_zone_counts() {
        let mut rng = Rng::new(42);
        let map = BiomeMap::generate(&mut rng, 50.0);
        let forest_count = map.zones.iter().filter(|z| z.biome == Biome::Forest).count();
        let rocky_count = map.zones.iter().filter(|z| z.biome == Biome::Rocky).count();
        assert_eq!(forest_count, FOREST_ZONE_COUNT);
        assert_eq!(rocky_count, ROCKY_ZONE_COUNT);
    }
}
