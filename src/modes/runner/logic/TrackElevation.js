// The slope joins two plateaus, with gentler grades at both ends.
const slopeProfile = [0, 0.16, 0.5, 0.84, 1];
const turnProfile = [0, 0.04, 0.14, 0.30, 0.52];

export function createTrackElevation(segmentLength, loopLength, waterGaps, {
  first = 150, interval = 380, amplitude = 3.5, variation = 0.9, turn = false
} = {}) {
  const profile = turn ? turnProfile : slopeProfile;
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
  let approachGrade = 0;
  let exitGrade = 0;
  let playerGrade = 0;

  function schedule(earliestStart) {
    start = Math.min(...starts.map(z => z + Math.ceil((earliestStart - z) / loopLength) * loopLength));
    end = start + slopeLength;
    rise = (Math.random() < 0.5 ? -1 : 1) * (amplitude + Math.random() * variation);
    const gradeChange = turn ? (profile.at(-1) - profile.at(-2)) / segmentLength : 0;
    // Allow consecutive bends, but steer back before the endless route faces away.
    if (turn && Math.abs(approachGrade + rise * gradeChange) > .67) rise = -rise;
    exitGrade = approachGrade + rise * gradeChange;
  }

  function heightAtDistance(position) {
    if (!Number.isFinite(start)) return 0;
    const along = position - start;
    if (along <= 0) return plateauHeight + approachGrade * along;
    if (along >= slopeLength) {
      return plateauHeight + approachGrade * slopeLength + rise * profile.at(-1) + exitGrade * (position - end);
    }
    const section = along / segmentLength;
    const index = Math.floor(section);
    return plateauHeight + approachGrade * along +
      rise * (profile[index] + (profile[index + 1] - profile[index]) * (section - index));
  }

  return {
    heading: () => Math.atan(playerGrade),
    reset(continueHeading = false) {
      distance = 0;
      plateauHeight = 0;
      approachGrade = turn && continueHeading ? playerGrade : 0;
      playerGrade = approachGrade;
      schedule(first + Math.random() * 90);
      playerHeight = heightAtDistance(distance);
    },
    update(travel) {
      distance += travel;
      // The old slope has passed behind the recycled scenery and active objects.
      if (distance > end + 2 * segmentLength) {
        if (turn) approachGrade = exitGrade;
        else plateauHeight += rise;
        schedule(distance + interval + Math.random() * 190);
      }
      playerHeight = heightAtDistance(distance);
      if (turn) {
        const half = segmentLength / 2;
        playerGrade = (heightAtDistance(distance + half) - heightAtDistance(distance - half)) / segmentLength;
      }
    },
    heightAt(z) {
      // Express the course height relative to the runner so jump physics stays ground-relative.
      // Rotate the lateral reference with the runner's heading after a turn.
      return heightAtDistance(distance - z) - playerHeight + playerGrade * z;
    },
    overlaps(minZ, maxZ) {
      return distance - maxZ < end && distance - minZ > start;
    }
  };
}
