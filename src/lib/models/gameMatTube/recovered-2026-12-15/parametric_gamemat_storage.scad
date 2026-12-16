/*
Parametric map/mat storage tube for FDM printing.
- Automatic segmentation with max piece height.
- End pieces are blind on the bed side when arranged for print.
- Intermediate pieces are hollow with female/male threaded ends.

OpenSCAD notes:
- `layout_mode = "print_bed"` arranges all parts on a centered 250x250 bed.
- `layout_mode = "assembled"` shows the final assembled tube.
*/
// =========================
// User parameters
// =========================
/* [Tube] */
// Final assembled internal usable length in millimeters.
total_length_mm = 400;        // [70:0.5:1200]
// Internal usable diameter in millimeters.
inner_diameter_mm = 65;       // [20:0.5:200]
// Wall thickness in millimeters.
wall_thickness_mm = 4.0;      // [2.5:0.2:6]

/* [Segmentation] */
// Maximum printable height per piece in millimeters.
max_piece_height_mm = 240;    // [60:0.5:350]
// Minimum number of pieces.
min_pieces = 2;               // [2:1:12]

/* [Thread] */
// Female thread engagement length in millimeters.
thread_length_mm = 40;        // [20:0.5:50]
// Diametric thread clearance in millimeters.
thread_clearance_mm = 0.60;   // [0:0.1:2]

/* [Layout] */
// Layout mode: print bed arrangement or assembled preview.
layout_mode = "print_bed";    // [print_bed, assembled]
// Print bed X size in millimeters.
bed_size_x_mm = 250;          // [120:0.5:500]
// Print bed Y size in millimeters.
bed_size_y_mm = 250;          // [120:0.5:500]

/* [Label] */
// Enable separate printable name labels.
label_enabled = true;
// Label width (tangential) in millimeters.
label_width_mm = 14;          // [10:0.5:18]
// Label requested length (axial) in millimeters.
label_length_mm = 120;        // [8:0.5:300]
// Label plate thickness in millimeters.
label_thickness_mm = 1.0;     // [0.8:0.1:2]
// Label insert clearance in millimeters.
label_insert_clearance_mm = 0.2; // [0:0.05:0.8]
// Enable snap lock for the label.
label_snap_enabled = true;

/* [Pattern] */
// Enable exterior surface pattern.
surface_pattern = true;
// Pattern groove depth in millimeters.
pattern_depth_mm = 0.20;      // [0.01:0.05:0.8]
// Number of pattern lanes per family.
pattern_lanes = 10;           // [2:1:40]
// Pattern angle in degrees.
pattern_angle = 45;           // [10:0.5:75]
// Pattern twist gain factor.
pattern_twist_gain = 1.0;     // [0.5:0.5:3]
// Pattern line width in millimeters.
pattern_line_width = 1.15;    // [0.2:0.5:3]

/* [Hidden] */
// Side rail bite per side in millimeters.
label_rail_bite_mm = 1.0;     // [0.5:0.1:2]
// Snap protrusion height in millimeters.
label_snap_height_mm = 0.5;   // [0.05:0.05:1.0]
// Snap protrusion axial length in millimeters.
label_snap_length_mm = 1.2;   // [0.4:0.5:3.0]
// Distance from insertion edge to snap protrusion in millimeters.
label_snap_offset_mm = 1.0;   // [0.2:0.5:5.0]
// Snap protrusion width factor over label width.
label_snap_width_factor = 0.7; // [0.3:0.05:1.0]
// Bevel amount for the label reinforcement frame (side + top) in millimeters.
label_frame_side_bevel_mm = 2.5; // [0.2:0.1:4.0]
// Label frame protrusion from tube surface in millimeters.
label_frame_depth_mm = 0.8;   // [0.5:0.1:1.2]
// End clearance for label insertion in millimeters.
label_insert_end_clearance_mm = 0.50; // [0:0.5:5]
// Depth of the visible label face recess in millimeters.
label_face_recess_mm = 1.10;  // [0.4:0.1:1.6]
/*
// Show debug label preview next to top female slot.
label_debug_fit_preview = false;
// Base radial offset for debug preview in millimeters.
label_debug_gap_mm = 0.0;     // [-20:0.5:20]
// Additional debug preview X offset in millimeters (applied over auto alignment).
label_debug_offset_x_mm = 0.0;
// Additional debug preview Y offset in millimeters (applied over auto alignment).
label_debug_offset_y_mm = 0.0; // [-50:0.5:50]
// Additional debug preview Z offset in millimeters (applied over auto alignment).
label_debug_offset_z_mm = 0.0; // [-50:0.5:50]
// Additional debug preview rotation in degrees (applied over auto alignment).
label_debug_rotate_deg = 0.0; // [-180:0.5:180]
*/
// Thread entry taper in millimeters.
thread_start_taper = 0.8;     // Entry taper for anti cross-threading (mm)
// Thread pitch in millimeters.
thread_pitch_mm = 10.0;
// Thread radial depth in millimeters.
thread_depth_mm = 0.65;
// Male thread shortfall versus female socket in millimeters.
male_thread_shortfall_mm = 5.0;
// Thread root fill fraction.
thread_root_fill = 0.32;      // 0..0.6: keeps thread root thick (prevents thin fins)
// Minimum wall thickness in thread zone in millimeters.
thread_min_wall = 1.0;        // Minimum wall in threaded zone (mm)
// Thread backend implementation.
thread_backend = "threads_scad"; // "threads_scad" (recommended) or "native"
// Thread tooth angle in degrees for threads.scad backend.
thread_tooth_angle = 80;      // Used by threads.scad backend
// Minimum tooth height clamp in millimeters.
thread_tooth_height_min = 0.20; // Safety clamp for threads.scad tooth_height
// Male thread end relief height in millimeters.
thread_end_relief_h = 0.0;    // Axial height of cylindrical relief at male thread tip
// Male thread end relief depth in millimeters.
thread_end_relief_depth = 1.10; // Radial amount removed at male thread tip
// Union overlap between body and thread in millimeters.
thread_union_overlap = 0.30;  // Overlap between tube body and male thread to avoid detached shells
// Shoulder blend height between body and thread in millimeters.
thread_shoulder_blend_h = 0.80; // Solid transition neck between body and thread
// End cap thickness in millimeters.
end_cap_thickness_mm = 3.7;   // Closed-end thickness (mm)
// End base bevel size in millimeters.
end_base_bevel_mm = 2.0;      // Tinkercad-like bevel size for end-piece bases (mm)
// Extra outer margin around connector in millimeters.
connector_outer_margin = 1.1; // Keeps thread hidden from outside silhouette (mm)
// Connector fit bias factor.
connector_fit_bias = 0.35;    // 0=min viable (more female wall), 1=max OD fill
// Equalize visible heights when assembled.
equalize_visible_heights = false; // true: balanced visible heights when assembled (may increase piece_count)
// Side taper depth in millimeters.
label_side_taper = 0.9;       // Visible side taper depth from bottom to top (mm)
// Label end chamfer in millimeters.
label_end_chamfer = 1.2;      // End taper on label plate for smoother side profile (mm)
// Extra trim for label plate lower side in millimeters (kept tied to base bevel).
label_part_bottom_trim_mm = end_base_bevel_mm;
// Extra keepout above lower relief area in millimeters (kept tied to base bevel).
label_bottom_keepout_mm = end_base_bevel_mm;
// Margin from slot ends in millimeters.
label_slot_z_margin_mm = 2.0;
// Fixed label count while only one insert slot is supported.
label_count = 1;              // Single insert slot currently supported
// Keep insert mode always enabled in current design.
label_insert_enabled = true;  // Label insert mode is mandatory in current design
// Keep label side walls flat in current design.
label_curved_sides = false;
// Auto-disable thread-zone restriction if wall is thick enough.
label_auto_thread_override = true;
// Minimum wall thickness to allow auto thread-zone override in millimeters.
label_override_min_wall_thickness_mm = 5.5;
// Spacing between labels on print bed in millimeters (currently irrelevant with single label).
label_print_spacing_mm = 8;
// Pattern bottom margin baseline in millimeters (derived per-piece from bevel).
pattern_bottom_margin = 0;
// Pattern top margin baseline in millimeters (kept equal to bottom margin).
pattern_top_margin = pattern_bottom_margin;

// Rendering detail (higher than default for smoother cylinders)
// Angular fragment size in degrees.
$fa = 1;
// Minimum fragment size in millimeters.
$fs = 0.45;

// Internal mapping from UI variables to model variables.
total_length = total_length_mm;
inner_diameter = inner_diameter_mm;
wall_thickness = wall_thickness_mm;
max_piece_height = max_piece_height_mm;
thread_length = thread_length_mm;
thread_pitch = thread_pitch_mm;
thread_depth = thread_depth_mm;
thread_clearance = thread_clearance_mm;
male_thread_shortfall = male_thread_shortfall_mm;
end_cap_thickness = end_cap_thickness_mm;
end_base_bevel = end_base_bevel_mm;
bed_size_x = bed_size_x_mm;
bed_size_y = bed_size_y_mm;
label_width = label_width_mm;
label_length = label_length_mm;
label_thickness = label_thickness_mm;
label_rail_bite = label_rail_bite_mm;
label_insert_clearance = label_insert_clearance_mm;
label_snap_height = label_snap_height_mm;
label_snap_length = label_snap_length_mm;
label_snap_offset = label_snap_offset_mm;
label_frame_side_bevel = label_frame_side_bevel_mm;
label_insert_end_clearance = label_insert_end_clearance_mm;
label_face_recess = label_face_recess_mm;
label_frame_depth = label_frame_depth_mm;
label_override_min_wall_thickness = label_override_min_wall_thickness_mm;
label_slot_z_margin = label_slot_z_margin_mm;
label_bottom_keepout = label_bottom_keepout_mm;
label_part_bottom_trim = label_part_bottom_trim_mm;
label_print_spacing = label_print_spacing_mm;
/*
label_debug_gap = label_debug_gap_mm;
label_debug_offset_x = label_debug_offset_x_mm;
label_debug_offset_y = label_debug_offset_y_mm;
label_debug_offset_z = label_debug_offset_z_mm;
*/
pattern_depth = pattern_depth_mm;

// =========================
// Derived values
// =========================
outer_diameter = inner_diameter + 2 * wall_thickness;
male_thread_length = thread_length - male_thread_shortfall;
joint_overlap_length = male_thread_length;

connector_major_max_d = outer_diameter - 2 * connector_outer_margin;
// Allow thin-wall presets by clamping the effective thread wall when necessary.
thread_min_wall_cap = max(0.6, wall_thickness - connector_outer_margin - thread_depth);
thread_min_wall_eff = min(thread_min_wall, thread_min_wall_cap);
connector_major_min_d = inner_diameter + 2 * (thread_min_wall_eff + thread_depth);
connector_major_d = connector_major_min_d + (connector_major_max_d - connector_major_min_d) * connector_fit_bias;
connector_core_d = connector_major_d - 2 * thread_depth;
thread_tooth_height_target = 2 * thread_depth * tan(thread_tooth_angle);
thread_tooth_height = min(thread_pitch * 0.90, max(thread_tooth_height_min, thread_tooth_height_target));

min_connector_wall = (connector_core_d - inner_diameter) / 2;

// Recursive piece count so each physical part <= max_piece_height.
function physical_piece_height(target_len, joint_len, n, eq_vis=false) =
    eq_vis ? (target_len / n + joint_len) : ((target_len + (n - 1) * joint_len) / n);

function compute_piece_count(target_len, joint_len, max_h, eq_vis=false, n=min_pieces) =
    (physical_piece_height(target_len, joint_len, n, eq_vis) <= max_h)
    ? n
    : compute_piece_count(target_len, joint_len, max_h, eq_vis, n + 1);

piece_count = compute_piece_count(total_length, joint_overlap_length, max_piece_height, equalize_visible_heights);
segment_visible_height = total_length / piece_count;
piece_height_male = physical_piece_height(total_length, joint_overlap_length, piece_count, equalize_visible_heights);
piece_height_top = equalize_visible_heights ? segment_visible_height : piece_height_male;
label_restrict_thread_zone = label_enabled ? !(label_auto_thread_override && wall_thickness >= label_override_min_wall_thickness) : false;
label_slot_excluded_bottom = label_restrict_thread_zone ? thread_length : 0;
label_slot_min_z = label_enabled ? (label_slot_excluded_bottom + label_slot_z_margin + label_bottom_keepout) : 0;
label_length_limit = label_enabled ? min(150, piece_height_top - label_slot_min_z) : 150;
label_length_eff = label_enabled ? min(label_length, label_length_limit) : label_length; // Used by negative slot
label_slot_length_eff = label_length_eff; // Exact negative slot reference length
label_tag_length_eff = label_enabled
    ? max(0.2, label_slot_length_eff - label_part_bottom_trim)
    : max(0.2, label_length - label_part_bottom_trim); // Positive/debug plate = slot minus bevel distance

// =========================
// Safety checks
// =========================
assert(total_length > 0, "total_length must be > 0");
assert(inner_diameter > 0, "inner_diameter must be > 0");
assert(wall_thickness >= 2.5 && wall_thickness <= 6, "wall_thickness must be in [2.5, 6] mm");
assert(thread_length > 0, "thread_length must be > 0");
assert(male_thread_shortfall >= 0 && male_thread_shortfall < thread_length, "male_thread_shortfall must be in [0, thread_length)");
assert(male_thread_length > 0, "male_thread_length must be > 0");
assert(thread_pitch > 0, "thread_pitch must be > 0");
assert(thread_depth > 0, "thread_depth must be > 0");
assert(thread_tooth_height > 0 && thread_tooth_height < thread_pitch, "Invalid thread geometry after clamping: tooth_height must be in (0, pitch)");
assert(thread_start_taper >= 0 && thread_start_taper <= thread_length / 2, "thread_start_taper must be between 0 and thread_length/2");
assert(thread_root_fill >= 0 && thread_root_fill < 0.7, "thread_root_fill must be in [0, 0.7)");
assert(thread_min_wall >= 0.6, "thread_min_wall should be >= 0.6 for FDM strength");
assert(thread_backend == "threads_scad" || thread_backend == "native", "thread_backend must be \"threads_scad\" or \"native\"");
assert(connector_fit_bias >= 0 && connector_fit_bias <= 1, "connector_fit_bias must be in [0,1]");
assert(end_base_bevel >= 0 && end_base_bevel < outer_diameter/4, "end_base_bevel out of range");
assert(thread_end_relief_h >= 0 && thread_end_relief_h < male_thread_length/2, "thread_end_relief_h must be in [0, male_thread_length/2)");
assert(thread_end_relief_depth >= 0 && thread_end_relief_depth <= (thread_depth + thread_min_wall * 0.8), "thread_end_relief_depth too large for current thread wall");
assert(thread_union_overlap >= 0 && thread_union_overlap < male_thread_length/2, "thread_union_overlap must be in [0, male_thread_length/2)");
assert(thread_shoulder_blend_h >= 0 && thread_shoulder_blend_h < male_thread_length/2, "thread_shoulder_blend_h must be in [0, male_thread_length/2)");
assert(piece_height_male <= max_piece_height + 1e-6, "Piece height exceeds max_piece_height");
assert(connector_major_min_d <= connector_major_max_d + 1e-6, "Not enough wall for internal thread. Increase wall_thickness or reduce thread_depth/thread_min_wall.");
assert(connector_major_d <= outer_diameter + 1e-6, "Thread connector exceeds outer diameter. Increase wall_thickness or reduce connector_outer_margin.");
assert(connector_major_d > inner_diameter + 2.0, "Connector too thin. Increase wall_thickness or reduce margins.");
assert(min_connector_wall >= thread_min_wall_eff - 1e-6, "Connector wall too thin. Increase wall_thickness or reduce thread_depth.");
assert(
    end_cap_thickness < (equalize_visible_heights ? piece_height_top : (piece_height_male - male_thread_length)),
    "end_cap_thickness too large for current piece geometry."
);
assert(!label_enabled || label_count >= 0, "label_count must be >= 0");
assert(!label_enabled || (label_width >= 10 && label_length > 10), "label dimensions are too small.");
assert(!label_enabled || label_thickness >= 0.8, "label_thickness should be >= 0.8 mm");
assert(!label_enabled || (label_rail_bite > 0 && label_rail_bite < label_width / 2), "label_rail_bite must be in (0, label_width/2)");
assert(!label_enabled || label_insert_clearance >= 0, "label_insert_clearance must be >= 0");
assert(!label_enabled || (label_snap_enabled == true || label_snap_enabled == false), "label_snap_enabled must be boolean");
assert(!label_enabled || !label_snap_enabled || label_snap_height > 0, "label_snap_height must be > 0");
assert(!label_enabled || !label_snap_enabled || label_snap_length > 0, "label_snap_length must be > 0");
assert(!label_enabled || !label_snap_enabled || label_snap_offset >= 0, "label_snap_offset must be >= 0");
assert(!label_enabled || !label_snap_enabled || (label_snap_width_factor > 0 && label_snap_width_factor <= 1), "label_snap_width_factor must be in (0,1]");
assert(!label_enabled || label_frame_side_bevel >= 0, "label_frame_side_bevel must be >= 0");
assert(!label_enabled || label_insert_end_clearance >= 0, "label_insert_end_clearance must be >= 0");
assert(!label_enabled || (label_face_recess >= 0 && label_face_recess < wall_thickness), "label_face_recess must be in [0, wall_thickness)");
assert(!label_enabled || label_frame_depth > 0, "label_frame_depth must be > 0");
assert(!label_enabled || (label_curved_sides == true || label_curved_sides == false), "label_curved_sides must be boolean");
assert(!label_enabled || label_side_taper >= 0, "label_side_taper must be >= 0");
assert(!label_enabled || (label_end_chamfer >= 0 && label_end_chamfer < label_length / 3), "label_end_chamfer out of range");
assert(!label_enabled || (label_auto_thread_override == true || label_auto_thread_override == false), "label_auto_thread_override must be boolean");
assert(!label_enabled || label_override_min_wall_thickness >= 0, "label_override_min_wall_thickness must be >= 0");
assert(!label_enabled || label_slot_z_margin >= 0, "label_slot_z_margin must be >= 0");
assert(!label_enabled || label_bottom_keepout >= 0, "label_bottom_keepout must be >= 0");
assert(!label_enabled || label_part_bottom_trim >= 0, "label_part_bottom_trim must be >= 0");
assert(!label_enabled || label_length_limit > 8, "No room for label slot with current thread/margin constraints.");
assert(!label_enabled || label_tag_length_eff > 0, "Computed label_tag_length_eff must be > 0");
/*
assert(!label_enabled || (label_debug_fit_preview == true || label_debug_fit_preview == false), "label_debug_fit_preview must be boolean");
assert(!label_enabled || (label_debug_offset_x >= -200 && label_debug_offset_x <= 200), "label_debug_offset_x out of practical range");
assert(!label_enabled || (label_debug_offset_y >= -200 && label_debug_offset_y <= 200), "label_debug_offset_y out of practical range");
assert(!label_enabled || (label_debug_offset_z >= -200 && label_debug_offset_z <= 200), "label_debug_offset_z out of practical range");
assert(!label_enabled || (label_debug_rotate_deg >= -180 && label_debug_rotate_deg <= 180), "label_debug_rotate_deg out of range");
*/

echo("---- Tube summary ----");
echo(str("piece_count = ", piece_count));
echo(str("piece_height_male = ", piece_height_male));
echo(str("piece_height_top = ", piece_height_top));
echo(str("outer_diameter = ", outer_diameter));
if (thread_min_wall_eff < thread_min_wall - 1e-6)
    echo(str("NOTE: thread_min_wall clamped from ", thread_min_wall, " to ", thread_min_wall_eff, " for current wall_thickness."));
echo(str("label_slot_length_eff = ", label_slot_length_eff));
echo(str("label_part_bottom_trim = ", label_part_bottom_trim));
echo(str("label_tag_length_eff = ", label_tag_length_eff));

// Keep include below the Customizer parameters so OpenSCAD can detect them.
include <threads-scad/threads.scad>;

// Override demo from threads.scad so cloud include does not render sample parts.
module Demo() {}

// =========================
// Thread geometry helpers
// =========================
module buttress_thread_ridge_2d(pitch, depth) {
    // Asymmetric buttress-like profile tuned for plastic parts.
    // Steeper "load" flank, gentler "relief" flank, broad crest/root.
    root = depth * thread_root_fill;
    crest = depth;
    polygon([
        [0, 0],
        [root, 0.06 * pitch],               // root rounding
        [crest, 0.18 * pitch],              // steep load flank
        [crest, 0.52 * pitch],              // broad crest
        [root + 0.20 * (depth - root), 0.84 * pitch], // gentle relief flank
        [root, 0.95 * pitch],               // root rounding
        [0, pitch]
    ]);
}

module native_external_thread_solid(major_d, length, pitch, depth) {
    turns = length / pitch;
    union() {
        cylinder(d = major_d - 2 * depth, h = length);
        linear_extrude(
            height = length,
            twist = 360 * turns,
            slices = max(64, ceil(turns * 64)),
            convexity = 10
        )
            translate([(major_d - 2 * depth) / 2, 0, 0])
                buttress_thread_ridge_2d(pitch, depth);

        // Gentle entry/exit taper to improve engagement in plastics.
        cylinder(
            h = thread_start_taper,
            d1 = major_d - depth,
            d2 = major_d
        );
        translate([0, 0, length - thread_start_taper])
            cylinder(
                h = thread_start_taper,
                d1 = major_d,
                d2 = major_d - depth
            );
    }
}

module external_thread_solid(major_d, length, pitch, depth) {
    if (thread_backend == "threads_scad") {
        // External thread from threads.scad (more robust than custom sweep).
        ScrewThread(
            outer_diam = major_d,
            height = length,
            pitch = pitch,
            tooth_angle = thread_tooth_angle,
            tolerance = 0,
            tip_height = 0,
            tooth_height = thread_tooth_height,
            tip_min_fract = 0.25
        );
    } else {
        native_external_thread_solid(major_d, length, pitch, depth);
    }
}

module internal_thread_cut(major_d, length, pitch, depth, clr) {
    // Slightly oversized male thread used as boolean cutter for female thread.
    if (thread_backend == "threads_scad") {
        ScrewThread(
            outer_diam = major_d + clr,
            height = length + 0.02,
            pitch = pitch,
            tooth_angle = thread_tooth_angle,
            tolerance = 0,
            tip_height = thread_start_taper,
            tooth_height = thread_tooth_height,
            tip_min_fract = 0.25
        );
    } else {
        external_thread_solid(
            major_d = major_d + 2 * clr,
            length = length + 0.02,
            pitch = pitch,
            depth = depth + 0.35 * clr
        );
    }
}

module male_spigot(length) {
    relief_h = max(0, min(thread_end_relief_h, length));
    threaded_h = max(0, length - relief_h);
    relief_tip_d = max(inner_diameter + 0.2, connector_major_d - 2 * thread_end_relief_depth);

    difference() {
        union() {
            if (threaded_h > 0)
                external_thread_solid(
                    major_d = connector_major_d,
                    length = threaded_h,
                    pitch = thread_pitch,
                    depth = thread_depth
                );

            // Straight pilot at tip: true cylindrical relief + flat end.
            if (relief_h > 0)
                translate([0, 0, threaded_h])
                    cylinder(h = relief_h, d = relief_tip_d);
        }

        translate([0, 0, -0.1])
            cylinder(d = inner_diameter, h = length + 0.2);
    }
}

// =========================
// Surface pattern
// =========================
module pattern_grooves(h, z0, phase_z_global=0) {
    r = outer_diameter / 2 - pattern_depth * 0.5;
    circumference = 2 * PI * r;
    lane_count = max(16, pattern_lanes);
    lane_step = 360 / lane_count;
    lead = circumference / max(0.15, tan(pattern_angle));
    twist_deg = 360 * (h / lead) * pattern_twist_gain;
    // Global axial phase to keep pattern continuity across segmented pieces.
    // Negative sign matches OpenSCAD linear_extrude(twist=...) orientation.
    phase_deg = -360 * (phase_z_global / lead) * pattern_twist_gain;
    groove_w = max(0.75, pattern_line_width);
    groove_radial = max(0.8, pattern_depth * 2.0);
    slices_n = max(72, ceil(h * 2.8));

    for (a = [0 : lane_step : 360 - lane_step]) {
        // Family A helical grooves.
        rotate([0, 0, a + phase_deg])
            translate([0, 0, z0])
                linear_extrude(
                    height = h,
                    twist = twist_deg,
                    slices = slices_n,
                    convexity = 8
                )
                    translate([r, 0, 0])
                        square([groove_radial, groove_w], center = true);

        // Family B, opposite helix and half-step phase for clearer diamonds.
        rotate([0, 0, a + lane_step * 0.5 - phase_deg])
            translate([0, 0, z0])
                linear_extrude(
                    height = h,
                    twist = -twist_deg,
                    slices = slices_n,
                    convexity = 8
                )
                    translate([r, 0, 0])
                        square([groove_radial, groove_w], center = true);
    }
}

module beveled_outer_body(h, bevel_bottom=false, bevel_top=false) {
    bb = (bevel_bottom ? end_base_bevel : 0);
    tb = (bevel_top ? end_base_bevel : 0);
    mid_h = h - bb - tb;

    if (bb > 0)
        cylinder(h = bb, d1 = outer_diameter - 2 * bb, d2 = outer_diameter);

    if (mid_h > 0)
        translate([0, 0, bb])
            cylinder(h = mid_h, d = outer_diameter);

    if (tb > 0)
        translate([0, 0, h - tb])
            cylinder(h = tb, d1 = outer_diameter, d2 = outer_diameter - 2 * tb);
}

// =========================
// Generic piece builder
// =========================
module tube_piece(h, female_bottom=false, male_top=false, closed_bottom=false, closed_top=false, bevel_bottom=false, bevel_top=false, piece_stack_z=0) {
    body_h = h - (male_top ? male_thread_length : 0);

    difference() {
        union() {
            beveled_outer_body(body_h, bevel_bottom = bevel_bottom, bevel_top = bevel_top);
            if (male_top) {
                // Solid transition neck: guarantees there is no gap between
                // main body and threaded section (print-safe manifold).
                translate([0, 0, body_h - thread_union_overlap])
                    cylinder(
                        h = thread_shoulder_blend_h + thread_union_overlap,
                        d1 = outer_diameter,
                        d2 = connector_major_d
                    );

                // Start thread after the transition neck.
                translate([0, 0, body_h - thread_union_overlap + thread_shoulder_blend_h])
                    male_spigot(male_thread_length + thread_union_overlap - thread_shoulder_blend_h);
            }

            // Local exterior reinforcement around label slot to prevent fragile lips.
            if (label_enabled && label_insert_enabled && female_bottom && closed_top) {
                r_slot_inner_w = label_width + 2 * label_insert_clearance;
                r_slot_min_z = label_slot_excluded_bottom + label_slot_z_margin + label_bottom_keepout;
                r_slot_len = min(label_length_eff, max(8, h - r_slot_min_z));
                r_slot_z0 = h - r_slot_len;
                r_reinf_depth = max(0.4, label_frame_depth);
                // Anchor top bridge to the real insert start Z (no floating offset).
                // Use the same thickness formula inline to avoid dependency on assignment order.
                r_reinf_z0 = max(0, r_slot_z0 - max(2.8, label_rail_bite + label_insert_clearance + 1.8));
                r_reinf_z1_max = (bevel_top ? (h - end_base_bevel) : h);
                r_reinf_z1_nom = r_slot_z0 + r_slot_len + 0.6;
                r_reinf_z1 = min(r_reinf_z1_max, r_reinf_z1_nom);
                r_reinf_h = max(0.8, r_reinf_z1 - r_reinf_z0);
                // Single frame thickness variable for both sides and top bridge.
                r_frame_thickness = max(2.8, label_rail_bite + label_insert_clearance + 1.8);
                r_frame_top_bottom = r_frame_thickness;
                // Keep inner frame opening aligned with the rail mouth.
                r_slot_open_w = max(0.6, r_slot_inner_w - 2 * max(0.2, label_rail_bite));
                r_window_w = r_slot_open_w;
                // Grow frame outwards so reinforcement does not intrude into the label path.
                r_reinf_w = r_window_w + 2 * r_frame_thickness;
                // Keep top bridge only (remove bottom bridge for printability).
                r_window_h = max(0.6, r_reinf_h - r_frame_top_bottom);
                r_outer = outer_diameter / 2;
                r_theta_outer = asin(min(0.999, (r_reinf_w / 2) / max(0.01, r_outer)));
                r_theta_window = asin(min(0.999, (r_window_w / 2) / max(0.01, r_outer)));
                // Share same user parameter for top and side bevels.
                r_end_bevel = min(max(0.2, label_frame_side_bevel), r_reinf_h / 3, r_reinf_depth * 1.2);
                // Side bevel amount (visual chamfer), independent from side wall base thickness.
                r_side_bevel = min(max(0.2, label_frame_side_bevel), r_frame_thickness * 0.95, r_reinf_depth * 4.0);
                r_side_bevel_theta = max(0.6, min(r_theta_outer * 0.85, (r_side_bevel / max(0.01, r_outer)) * 180 / PI));
                // Cut only the OUTER shell so side frame width stays constant.
                r_side_bevel_shell = max(0.35, min(r_reinf_depth * 0.9, 0.35 + 0.20 * r_side_bevel));
                r_cut_r_in = max(r_outer + 0.02, r_outer + r_reinf_depth - r_side_bevel_shell);
                r_cut_r_out = r_outer + r_reinf_depth + 0.20;
                // Tiny angular overscan avoids coplanar sliver remnants at frame borders.
                r_cut_theta_overscan = 0.35;

                // Curved exterior reinforcing frame: both outer and inner faces follow the tube curvature.
                difference() {
                    // Outer curved sector.
                    translate([0, 0, r_reinf_z0])
                        rotate([0, 0, -r_theta_outer])
                            rotate_extrude(angle = 2 * r_theta_outer, convexity = 8)
                                translate([r_outer - 0.02, 0, 0])
                                    polygon([
                                        [0, 0],
                                        [r_reinf_depth + 0.04, r_end_bevel],
                                        [r_reinf_depth + 0.04, r_reinf_h - r_end_bevel],
                                        [0, r_reinf_h]
                                    ]);

                    // Inner curved window (subtracted), same cylindrical reference.
                    // Start inner window at lower Z + top-thickness so top bridge remains.
                    translate([0, 0, r_reinf_z0 + r_frame_top_bottom])
                        rotate([0, 0, -r_theta_window])
                            rotate_extrude(angle = 2 * r_theta_window, convexity = 8)
                                translate([r_outer - 0.08, 0, 0])
                                    square([r_reinf_depth + 0.18, r_window_h]);

                    // Lateral side bevels (left/right): triangular wedge cuts on the outer frame edges.
                    translate([0, 0, r_reinf_z0 - 0.02])
                        linear_extrude(height = r_reinf_h + 0.04, convexity = 6)
                            polygon([
                                [r_cut_r_in * cos( r_theta_outer + r_cut_theta_overscan), r_cut_r_in * sin( r_theta_outer + r_cut_theta_overscan)],
                                [r_cut_r_out * cos( r_theta_outer - r_side_bevel_theta), r_cut_r_out * sin( r_theta_outer - r_side_bevel_theta)],
                                [r_cut_r_out * cos( r_theta_outer + r_cut_theta_overscan), r_cut_r_out * sin( r_theta_outer + r_cut_theta_overscan)]
                            ]);

                    translate([0, 0, r_reinf_z0 - 0.02])
                        linear_extrude(height = r_reinf_h + 0.04, convexity = 6)
                            polygon([
                                [r_cut_r_in * cos(-r_theta_outer - r_cut_theta_overscan), r_cut_r_in * sin(-r_theta_outer - r_cut_theta_overscan)],
                                [r_cut_r_out * cos(-r_theta_outer + r_side_bevel_theta), r_cut_r_out * sin(-r_theta_outer + r_side_bevel_theta)],
                                [r_cut_r_out * cos(-r_theta_outer - r_cut_theta_overscan), r_cut_r_out * sin(-r_theta_outer - r_cut_theta_overscan)]
                            ]);
                }
            }
        }

        // Main bore (reduced by end caps when required).
        main_bore_z0 = closed_bottom ? end_cap_thickness : 0;
        main_bore_z1 = closed_top ? (h - end_cap_thickness) : h;

        if (main_bore_z1 > main_bore_z0)
            translate([0, 0, main_bore_z0 - 0.05])
                cylinder(d = inner_diameter, h = (main_bore_z1 - main_bore_z0) + 0.10);

        // Female threaded socket at the lower side.
        if (female_bottom) {
            translate([0, 0, -0.01])
                internal_thread_cut(
                    major_d = connector_major_d,
                    length = thread_length,
                    pitch = thread_pitch,
                    depth = thread_depth,
                    clr = thread_clearance
                );

            // Lead-in chamfer to help threading.
            translate([0, 0, -0.01])
                cylinder(
                    h = 1.2,
                    d1 = connector_major_d + thread_clearance + 0.7,
                    d2 = connector_major_d + thread_clearance
                );

            // Optional side slot with two lateral rails for label insertion on the top female end piece only.
            if (label_enabled && label_insert_enabled && closed_top) {
                slot_inner_w = label_width + 2 * label_insert_clearance;
                slot_lip_bite = max(0.2, label_rail_bite);
                slot_open_w = max(0.6, slot_inner_w - 2 * slot_lip_bite);
                slot_min_z = label_slot_excluded_bottom + label_slot_z_margin + label_bottom_keepout;
                slot_len_max = max(8, h - slot_min_z);
                slot_len = min(label_length_eff, slot_len_max);
                // Keep insertion opening on user "bottom" (model higher Z), with top stop on lower Z side.
                slot_z0 = h - slot_len;
                slot_entry_h = max(0.8, label_insert_end_clearance + 0.6);
                // Visible rail depth on the outer face (larger than skin so rails are clearly present).
                slot_depth_face = max(0.45, min(1.2, label_face_recess));
                slot_depth_entry = max(0.25, label_face_recess);
                slot_depth_channel = slot_depth_face + label_thickness + label_insert_clearance;
                slot_depth_inner_only = max(0.2, slot_depth_channel - slot_depth_face);
                slot_entry_open_w = slot_inner_w;
                slot_face_x0 = outer_diameter / 2 - slot_depth_face - 0.02;
                slot_entry_x0 = outer_diameter / 2 - slot_depth_entry - 0.02;
                slot_channel_x0 = outer_diameter / 2 - slot_depth_channel - 0.02;

                // Inner channel (full width): where the flat label slides.
                translate([slot_channel_x0, -slot_inner_w / 2, slot_z0 - 0.01])
                    cube([slot_depth_inner_only + 0.08, slot_inner_w, slot_len + 0.02]);

                // Outer narrow opening: leaves two side rails (lips) that hold label by its sides.
                translate([slot_face_x0, -slot_open_w / 2, slot_z0 - 0.01])
                    cube([slot_depth_face + 0.06, slot_open_w, max(0.02, slot_len - slot_entry_h + 0.03)]);

                // Bottom mouth (user bottom = model higher Z): full width so insertion is possible.
                translate([slot_entry_x0, -slot_entry_open_w / 2, slot_z0 + slot_len - slot_entry_h - 0.01])
                    cube([slot_depth_entry + 0.06, slot_entry_open_w, slot_entry_h + 0.02]);

                if (label_snap_enabled) {
                    snap_w = max(2.0, min(slot_inner_w - 0.4, label_width * label_snap_width_factor));
                    snap_z2 = slot_z0 + slot_len - label_snap_offset;
                    snap_z1 = max(slot_z0 + 0.4, snap_z2 - label_snap_length);
                    snap_depth = label_snap_height + label_insert_clearance;
                    snap_wall_x = slot_channel_x0;

                    // Single snap pocket on channel floor (entry side): ramp + short stop face.
                    hull() {
                        translate([snap_wall_x - 0.02, -snap_w / 2, snap_z1])
                            cube([0.03, snap_w, 0.02]);
                        translate([snap_wall_x - snap_depth - 0.02, -snap_w / 2, snap_z2 - 0.02])
                            cube([snap_depth + 0.04, snap_w, 0.02]);
                    }
                    translate([snap_wall_x - snap_depth - 0.02, -snap_w / 2, snap_z2 - 0.22])
                        cube([snap_depth + 0.04, snap_w, 0.24]);
                }
            }
        }

        // Decorative/functional grip pattern on the visible body area.
        if (surface_pattern) {
            pattern_z0 = (bevel_bottom ? end_base_bevel : 0) + pattern_bottom_margin;
            pattern_z1 = body_h - ((bevel_top ? end_base_bevel : 0) + pattern_top_margin);
            pattern_h = pattern_z1 - pattern_z0;

            if (pattern_h > 2) {
                // Protect label slot rails from pattern cuts: keep a smooth stripe around the slot.
                pattern_slot_protect = label_enabled && label_insert_enabled && female_bottom && closed_top;

                if (pattern_slot_protect) {
                    p_slot_inner_w = label_width + 2 * label_insert_clearance;
                    p_slot_open_w = max(0.6, p_slot_inner_w - 2 * max(0.2, label_rail_bite));
                    p_frame_thickness = max(2.8, label_rail_bite + label_insert_clearance + 1.8);
                    p_reinf_w = p_slot_open_w + 2 * p_frame_thickness;
                    p_slot_min_z = label_slot_excluded_bottom + label_slot_z_margin + label_bottom_keepout;
                    p_slot_len = min(label_length_eff, max(8, h - p_slot_min_z));
                    p_slot_z0 = h - p_slot_len;
                    // Match keepout to reinforcement width to avoid an extra smooth gap.
                    p_keepout_w = p_reinf_w + 0.10;
                    p_keepout_depth = max(1.4, label_face_recess + pattern_depth + 1.2);
                    // Keepout Z span follows the reinforcement frame, with extra margin at lower-Z side
                    // (top-bridge area) so pattern never eats that bridge.
                    p_slot_entry_h = max(0.8, label_insert_end_clearance + 0.6);
                    p_slot_rails_z1 = p_slot_z0 + max(0.8, p_slot_len - p_slot_entry_h);
                    p_reinf_z0 = max(0, p_slot_z0 - 0.6);
                    p_reinf_z1 = min((bevel_top ? (h - end_base_bevel) : h), p_slot_rails_z1);
                    p_keepout_z0 = max(pattern_z0, p_reinf_z0 - max(0.6, label_frame_side_bevel));
                    p_keepout_z1 = min(pattern_z1, p_reinf_z1 + 0.8);
                    p_keepout_h = p_keepout_z1 - p_keepout_z0;

                    if (p_keepout_h > 0.2)
                        difference() {
                            pattern_grooves(pattern_h, pattern_z0, piece_stack_z + pattern_z0);
                            translate([outer_diameter / 2 - p_keepout_depth, -p_keepout_w / 2, p_keepout_z0 - 0.02])
                                cube([p_keepout_depth + 1.2, p_keepout_w, p_keepout_h + 0.04]);
                        }
                    else
                        pattern_grooves(pattern_h, pattern_z0, piece_stack_z + pattern_z0);
                } else
                    pattern_grooves(pattern_h, pattern_z0, piece_stack_z + pattern_z0);
            }
        }
    }
}

// =========================
// Specific parts
// =========================
module bottom_end_piece(h, piece_stack_z=0) {
    // Blind at bottom (bed side in print), male thread on top.
    tube_piece(
        h = h,
        female_bottom = false,
        male_top = true,
        closed_bottom = true,
        closed_top = false,
        bevel_bottom = true,
        bevel_top = false,
        piece_stack_z = piece_stack_z
    );
}

module middle_piece(h, piece_stack_z=0) {
    // Hollow part with female bottom and male top.
    tube_piece(
        h = h,
        female_bottom = true,
        male_top = true,
        closed_bottom = false,
        closed_top = false,
        bevel_bottom = false,
        bevel_top = false,
        piece_stack_z = piece_stack_z
    );
}

module top_end_piece(h, piece_stack_z=0) {
    // Female bottom and blind top in assembled orientation.
    tube_piece(
        h = h,
        female_bottom = true,
        male_top = false,
        closed_bottom = false,
        closed_top = true,
        bevel_bottom = false,
        bevel_top = true,
        piece_stack_z = piece_stack_z
    );
}

function arc_side_inset(z, r) =
    (z <= 0 || r <= 0 || z >= r)
    ? 0
    : r - sqrt(max(0.0001, r * r - z * z));

module label_plate_body(width, length, thickness, side_r, side_samples=20) {
    if (!label_curved_sides || side_r <= 0 || side_r <= thickness) {
        difference() {
            cube([width, length, thickness]);

            if (label_end_chamfer > 0) {
                // Front end chamfer.
                translate([-0.02, -0.01, thickness - label_end_chamfer])
                    rotate([0, 90, 0])
                        linear_extrude(height = width + 0.04)
                            polygon([[0, 0], [label_end_chamfer + 0.02, 0], [0, label_end_chamfer + 0.02]]);

                // Back end chamfer.
                translate([-0.02, length + 0.01, thickness - label_end_chamfer])
                    rotate([0, 90, 0])
                        linear_extrude(height = width + 0.04)
                            polygon([[0, 0], [0, -label_end_chamfer - 0.02], [label_end_chamfer + 0.02, 0]]);
            }
        }
    } else {
        difference() {
            translate([0, length, 0])
                rotate([90, 0, 0])
                linear_extrude(height = length, convexity = 8)
                    polygon(
                        concat(
                            [for (i = [0 : side_samples])
                                let(
                                    z = i * thickness / side_samples,
                                    curved = arc_side_inset(z, side_r),
                                    tapered = label_side_taper * (1 - z / max(0.001, thickness)),
                                    inset = min(width / 2 - 0.2, max(curved, tapered))
                                )
                                    [inset, z]
                            ],
                            [for (i = [side_samples : -1 : 0])
                                let(
                                    z = i * thickness / side_samples,
                                    curved = arc_side_inset(z, side_r),
                                    tapered = label_side_taper * (1 - z / max(0.001, thickness)),
                                    inset = min(width / 2 - 0.2, max(curved, tapered))
                                )
                                    [width - inset, z]
                            ]
                        )
                    );

            if (label_end_chamfer > 0) {
                // Front end chamfer.
                translate([-0.02, -0.01, thickness - label_end_chamfer])
                    rotate([0, 90, 0])
                        linear_extrude(height = width + 0.04)
                            polygon([[0, 0], [label_end_chamfer + 0.02, 0], [0, label_end_chamfer + 0.02]]);

                // Back end chamfer.
                translate([-0.02, length + 0.01, thickness - label_end_chamfer])
                    rotate([0, 90, 0])
                        linear_extrude(height = width + 0.04)
                            polygon([[0, 0], [0, -label_end_chamfer - 0.02], [label_end_chamfer + 0.02, 0]]);
            }
        }
    }
}

// =========================
// Label tag
// =========================
module content_label_tag() {
    plate_len = label_tag_length_eff;
    side_curve_r = outer_diameter / 2;

    union() {
        // Flat label plate retained by side rails in female slot.
        label_plate_body(label_width, plate_len, label_thickness, side_curve_r);

        if (label_snap_enabled) {
            snap_w = max(2.0, min(label_width - 0.4, label_width * label_snap_width_factor));
            snap_x0 = (label_width - snap_w) / 2;
            snap_y2 = plate_len - label_snap_offset;
            snap_y1 = max(0.4, snap_y2 - label_snap_length);

            // Single triangular snap protrusion near insertion edge.
            hull() {
                translate([snap_x0, snap_y1, label_thickness])
                    cube([snap_w, 0.02, 0.02]);
                translate([snap_x0, snap_y2 - 0.02, label_thickness])
                    cube([snap_w, 0.02, label_snap_height]);
            }
        }
    }
}

module part_by_index(idx) {
    stack_z = idx * (piece_height_male - joint_overlap_length);
    if (idx == 0)
        bottom_end_piece(piece_height_male, piece_stack_z = stack_z);
    else if (idx == piece_count - 1)
        top_end_piece(piece_height_top, piece_stack_z = stack_z);
    else
        middle_piece(piece_height_male, piece_stack_z = stack_z);
}

module part_for_print(idx) {
    // Keep blind side of both end pieces against the print bed.
    if (idx == piece_count - 1)
        translate([0, 0, piece_height_top])
            rotate([180, 0, 0])
                part_by_index(idx);
    else
        part_by_index(idx);
}

/*
module label_fit_preview_local(h_local) {
    slot_min_z = label_slot_excluded_bottom + label_slot_z_margin + label_bottom_keepout;
    slot_len = min(label_length_eff, max(8, h_local - slot_min_z));
    slot_z0 = h_local - slot_len;
    radial_extent = label_thickness + (label_snap_enabled ? label_snap_height : 0);
    // Auto-align debug label from current geometry so it tracks diameter/label changes.
    dbg_auto_offset_x = -0.6 * label_width;
    dbg_auto_offset_y = -label_insert_clearance;
    dbg_auto_offset_z = 0;
    dbg_auto_rotate_deg = -90;
    x_pos = outer_diameter / 2 + label_debug_gap + dbg_auto_offset_x + label_debug_offset_x;
    y_pos = radial_extent + dbg_auto_offset_y + label_debug_offset_y;
    z_pos = slot_z0 + dbg_auto_offset_z + label_debug_offset_z;
    dbg_len = label_tag_length_eff;
    dbg_center_x = label_width / 2;
    dbg_center_y = -radial_extent / 2;
    dbg_center_z = dbg_len / 2;

    color([1.0, 0.15, 0.15, 0.85])
        translate([x_pos, y_pos, z_pos])
            // Keep label length aligned with Z (tube axis) and rotate around placed Z axis at label center.
            translate([dbg_center_x, dbg_center_y, dbg_center_z])
                rotate([0, 0, dbg_auto_rotate_deg + label_debug_rotate_deg])
                    translate([-dbg_center_x, -dbg_center_y, -dbg_center_z])
                        rotate([90, 0, 0])
                            content_label_tag();
}

module label_fit_preview_in_assembled() {
    top_piece_z0 = (piece_count - 1) * (piece_height_male - joint_overlap_length);
    translate([0, 0, top_piece_z0])
        label_fit_preview_local(piece_height_top);
}
*/

// =========================
// Layouts
// =========================
module print_bed_layout() {
    cols = max(1, ceil(sqrt(piece_count)));
    rows = max(1, ceil(piece_count / cols));

    step_x = bed_size_x / cols;
    step_y = bed_size_y / rows;

    echo(str("print grid cols/rows = ", cols, " / ", rows));
    if (step_x < outer_diameter || step_y < outer_diameter)
        echo("WARNING: Parts may overlap on the selected bed size.");

    for (i = [0 : piece_count - 1]) {
        col = i % cols;
        row = floor(i / cols);

        x = -bed_size_x / 2 + step_x * (col + 0.5);
        y = -bed_size_y / 2 + step_y * (row + 0.5);

        translate([x, y, 0])
            part_for_print(i);
    }

    // Optional separate name tags (flat on bed, concavity up).
    if (label_enabled && label_count > 0) {
        tag_step = label_width + label_print_spacing;
        tag_total_w = (label_count - 1) * tag_step + label_width;
        // True centering by total label block width (important for label_count=1).
        tag_x0 = -tag_total_w / 2;

        // Keep labels outside the cylinder block footprint even for large diameters.
        part_r = outer_diameter / 2;
        parts_y_min_c = -bed_size_y / 2 + step_y * 0.5;
        parts_y_max_c = -bed_size_y / 2 + step_y * (rows - 0.5);
        parts_y_min = parts_y_min_c - part_r;
        parts_y_max = parts_y_max_c + part_r;
        tag_gap = max(4, label_print_spacing * 0.5);
        tag_h = label_tag_length_eff;

        tag_y_below = parts_y_min - tag_gap - tag_h;
        tag_y_above = parts_y_max + tag_gap;
        fit_below = (tag_y_below >= -bed_size_y / 2);
        fit_above = (tag_y_above + tag_h <= bed_size_y / 2);

        // Prefer bottom free area, then top; fallback clamps inside bed.
        tag_y = fit_below
            ? tag_y_below
            : (fit_above
                ? tag_y_above
                : max(-bed_size_y / 2 + 2, min(bed_size_y / 2 - tag_h - 2, parts_y_min - tag_h - 2)));

        if (tag_total_w > bed_size_x)
            echo("WARNING: Labels may exceed bed width. Reduce label_count/label_width or increase bed_size_x.");
        if (!(fit_below || fit_above))
            echo("WARNING: No fully free Y zone for labels; using clamped fallback position.");

        for (j = [0 : label_count - 1]) {
            translate([tag_x0 + j * tag_step, tag_y, 0])
                content_label_tag();
        }
    }

    // Debug overlay disabled for now.
}

module assembled_layout() {
    // Stack pieces and overlap each joint by effective male insertion length.
    for (i = [0 : piece_count - 1]) {
        z = i * (piece_height_male - joint_overlap_length);
        translate([0, 0, z])
            part_by_index(i);
    }

    // Debug preview disabled for now.
}

if (layout_mode == "assembled")
    assembled_layout();
else
    print_bed_layout();
