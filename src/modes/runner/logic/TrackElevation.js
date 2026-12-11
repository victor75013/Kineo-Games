// The slope joins two plateaus, with gentler grades at both ends.
const profile = [0, 0.16, 0.5, 0.84, 1];

export function createTrackElevation(segmentLength, loopLength, waterGaps) {
  const slopeLength = (profile.length - 1) * segmentLength;
  const riverEnds = waterGaps.map(gap => segmentLength / 2 - gap.position.z);
  const starts = riverEnds.filter((end, index) => {
    const nextEnd = riverEnds[index + 1] ?? riverEnds[0] + loopLength;
    return nextEnd - end >= slopeLength + segmentLength;
  });
  let distance = 0;
  let start = Infinity;
  let end = Infinity;
  let rise = 0;
  let plateauHeight = 0;
  let playerHeight = 0;

  function schedule(earliestStart) {
    start = Math.min(...starts.map(z => z + Math.ceil((earliestStart - z) / loopLength) * loopLength));
    end = start + slopeLength;
    rise = (Math.random() < 0.5 ? -1 : 1) * (3.5 + Math.random() * 0.9);
  }

  function heightAtDistance(position) {
    if (position <= start) return plateauHeight;
    if (position >= end) return plateauHeight + rise;
    const section = (position - start) / segmentLength;
    const index = Math.floor(section);
    return plateauHeight + rise * (profile[index] + (profile[index + 1] - profile[index]) * (section - index));
  }

  return {
    reset() {
      distance = 0;
      plateauHeight = 0;
      playerHeight = 0;
      schedule(150 + Math.random() * 90);
    },
    update(travel) {
      distance += travel;
      // The old slope has passed behind the recycled scenery and active objects.
      if (distance > end + 2 * segmentLength) {
        plateauHeight += rise;
        schedule(distance + 380 + Math.random() * 190);
      }
      playerHeight = heightAtDistance(distance);
    },
    heightAt(z) {
      // Express the course height relative to the runner so jump physics stays ground-relative.
      return heightAtDistance(distance - z) - playerHeight;
    },
    overlaps(minZ, maxZ) {
      return distance - maxZ < end && distance - minZ > start;
    }
  };
}
