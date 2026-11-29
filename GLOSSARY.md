# Horus

Horus is a mobile-first gym workout tracker for logging resistance training, managing a personal exercise library, and tracking strength progress and personal records over time.

## Language

### Workouts & Logging

**Workout**:
A single logged training event belonging to a user, with a name, duration, timestamp, and ordered Workout Exercises.
_Avoid_: Session, training log, routine

**Workout Exercise**:
An occurrence of an Exercise performed inside a specific Workout, holding its ordered Sets, optional difficulty rating, and notes.
_Avoid_: Exercise entry, logged exercise

**Set**:
A single attempt of a Workout Exercise recording weight (in kg), reps, and completion status.
_Avoid_: Row, rep set

**Completed Set**:
A Set marked as done; only Completed Sets count toward Personal Records, Weight Progression, Workout Volume, Workout Details, and Year in Training.
_Avoid_: Checked set, finished set

**Bodyweight Set**:
A Set logged with zero added weight (0 kg), representing body weight alone.
_Avoid_: Zero-weight set, unweighted set

**Rest Timer**:
An elapsed timer started when a Set is completed to pace recovery between Sets.
_Avoid_: Workout timer, stopwatch

**Preset**:
A planned reusable Workout template that starts a new Workout pre-populated with Exercises.
_Avoid_: Template, routine, program

### Exercises & Anatomy

**Exercise**:
A named movement owned by a user (for example, Bench Press) tagged with one or more Muscle Groups and referenced across Workouts.
_Avoid_: Catalog exercise, movement template

**Exercise Library**:
A user's personal collection of Exercises available for logging, editing, and merging.
_Avoid_: Exercise catalog, exercise list

**Muscle Group**:
One of the eight high-level training buckets (Chest, Back, Shoulders, Core, Biceps, Triceps, Glutes, Legs) used to browse and tag Exercises.
_Avoid_: Category, body part

**Muscle**:
A specific anatomical muscle (for example, lats, upper chest, quadriceps) that maps to a Muscle Group.
_Avoid_: Raw muscle, sub-muscle

**Merge**:
Folding one Exercise into another with the same name so their Muscle Groups and Workout history live under a single Exercise.
_Avoid_: Combine, deduplicate

### Progress & Records

**Set Volume**:
The total load lifted in a single Set, calculated as weight multiplied by reps (in kg).
_Avoid_: Single-set tonnage

**Workout Volume**:
The sum of Set Volume across all Completed Sets in a Workout (in kg).
_Avoid_: Total tonnage, session volume

**Personal Record (PR)**:
An all-time best performance for a user on a specific Exercise, achieved on a Completed Set.
_Avoid_: Best, high score, PB

**Weight PR**:
The heaviest weight lifted on a Completed Set for an Exercise.
_Avoid_: Max weight, 1RM

**Volume PR**:
The highest Set Volume achieved on a single Completed Set for an Exercise.
_Avoid_: Tonnage PR

**Bodyweight Reps PR**:
The highest rep count achieved on a Completed Bodyweight Set for an Exercise.
_Avoid_: Reps PR, rep record

**PR Set**:
A Completed Set that achieves one or more Personal Records; a Workout's PR count tallies PR Sets rather than individual record types.
_Avoid_: Record set

**Weight Progression**:
An Exercise's weekly maximum weight across Completed Sets of four or more reps over a chosen time range.
_Avoid_: Strength curve, max chart

**Year in Training**:
A calendar-year consistency heatmap showing daily Completed Set counts (bucketed in UTC).
_Avoid_: Activity graph, streak calendar
