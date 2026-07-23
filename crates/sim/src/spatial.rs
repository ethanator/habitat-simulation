use glam::Vec3;
use hecs::Entity;
use std::collections::HashMap;

/// Uniform-grid spatial hash rebuilt once per tick. Keeps forage/hunt/mate neighbor queries
/// close to O(1) per lookup instead of O(n) scans as population grows into the hundreds.
pub struct SpatialGrid {
    cell_size: f32,
    cells: HashMap<(i32, i32), Vec<(Entity, Vec3)>>,
    positions: HashMap<Entity, Vec3>,
}

impl SpatialGrid {
    pub fn new(cell_size: f32) -> Self {
        Self {
            cell_size,
            cells: HashMap::new(),
            positions: HashMap::new(),
        }
    }

    fn cell_of(&self, pos: Vec3) -> (i32, i32) {
        (
            (pos.x / self.cell_size).floor() as i32,
            (pos.z / self.cell_size).floor() as i32,
        )
    }

    pub fn clear(&mut self) {
        self.cells.clear();
        self.positions.clear();
    }

    pub fn insert(&mut self, entity: Entity, position: Vec3) {
        self.cells
            .entry(self.cell_of(position))
            .or_default()
            .push((entity, position));
        self.positions.insert(entity, position);
    }

    pub fn position_of(&self, entity: Entity) -> Option<Vec3> {
        self.positions.get(&entity).copied()
    }

    /// Calls `visit` for every entity in cells overlapping `radius` around `center`.
    /// Callers still need an exact distance check since this yields cell-level candidates.
    pub fn for_each_near(&self, center: Vec3, radius: f32, mut visit: impl FnMut(Entity, Vec3)) {
        let (cx, cz) = self.cell_of(center);
        let span = (radius / self.cell_size).ceil() as i32 + 1;
        for dz in -span..=span {
            for dx in -span..=span {
                if let Some(bucket) = self.cells.get(&(cx + dx, cz + dz)) {
                    for &(entity, pos) in bucket {
                        visit(entity, pos);
                    }
                }
            }
        }
    }

    pub fn nearest_within(
        &self,
        center: Vec3,
        radius: f32,
        mut predicate: impl FnMut(Entity) -> bool,
    ) -> Option<(Entity, f32)> {
        let mut best: Option<(Entity, f32)> = None;
        self.for_each_near(center, radius, |entity, pos| {
            if !predicate(entity) {
                return;
            }
            let dist = center.distance(pos);
            if dist <= radius && best.map_or(true, |(_, best_dist)| dist < best_dist) {
                best = Some((entity, dist));
            }
        });
        best
    }
}
