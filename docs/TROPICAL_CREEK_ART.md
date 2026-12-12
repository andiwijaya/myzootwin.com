# Tropical Creek • art and motion specification

## Scale and construction

Use glTF's right-handed, Y-up coordinates. Map X and Z come from `sceneOrigin`. Each cell spans 1 scene unit. Buildings use the cell centre plus their documented footprint offset. Apply the authored glTF transform once. Creatures face local +Z with yaw about Y. Keep the root over the simulation position, with the contact plane at Y = 0.079 plus the actual terrain height. Use the existing ramp solver for the savanna. Perched birds add their own commanded altitude. Camera framing may change screen scale. Do not change the skeleton size when switching LOD.

Keep walking surfaces, feeding ports, watering holes, closed fences and valid placement cells tied to the simulation. Dress the margin in clusters of three heights, keep all interaction points clear and leave readable gaps between plant silhouettes. Use contact shadows and a continuous colour field to link the islands of detail to the floor. Keep path borders warm sand, shadows cool, deep water teal, shallows pale jade. Main accents are mango, terracotta and a small amount of cream. Build with original faceted geometry, matte vertex colours and restrained specular water. Maintain clear contrast against both the sunlit and evening sky.

| Zone | Shape language | Primary contact to check |
| --- | --- | --- |
| Aviary | Broad layered leaves, bromeliad rosette, branches at different levels | Feet curl around the branch and bill reaches fruit before crumbs fall |
| Elephant grove | Muddy bank, driftwood, reed groups, shallow pond and timber deck | Trunk tip, surface ring, release drops and temporary wet skin |
| Lion savanna | Stepped rock shoulders, tawny seed heads and red shade | Feet follow grade, weight settles, rib cage expands, neighbour reacts |
| Giraffe plains | Flat acacia crowns, raised browse and tiered viewing edge | Mouth reaches foliage, branch rebounds and jaw continues chewing |
| Zebra grasslands | Curved dirt track, shallow puddles and grass tufts | Lips at grazing port, speckled contact, independent tail and herd timing |

## Ownership and animation

- [Asset register](../art/tropical-creek/manifest.json) pins editable provenance and the hashes of delivery catalogues. Per-file hash, size, textures and model IDs are in those catalogues. The scopes derive from [the scene inventory](qa/glb/SCENE_ASSET_AUDIT.md). No new rights are implied for source library distribution. Keep the existing dependency notices.
- A template owns its geometry and textures. Each resident borrows those objects, owns one independent skeleton, plant constraints and blend state. Swap detail only after successful validation, carry the pose across, and release old resources on replacement or removal. A failed request keeps the previous valid representation and permits retry.
- At distance favour low meshes and batched details. Upgrade only visible near subjects when permitted by the selected profile. Switch with hysteresis. Reuse particle and instance capacity, cull hidden residents while continuing canonical decisions, and stop all motion and one-shot cues during pause. Silent and reduced-motion play must preserve event meaning.
- Read the simulation clock for pose and phase. Event identity uses the individual, service or behaviour transition and tick. Do not infer success from merely walking toward a port. Never advance hunger or issue a cash transaction from the renderer. Ornamental glances, idle delays and blinks are deterministic per resident. Resolve pose transitions before the final contact check.
- Keep a narrow context of real paths and planting around a focused habitat. Soften only foreground geometry that crosses a sightline. Preserve the pick filter, restore occluders on edit or exit and keep heads inside the reset view from every quarter turn.

## Repeatable comparison

Use the register's comparison fixture values. Restore the same synthetic five-habitat, 14-resident checkpoint, wait for all visible models and keep the game paused. Use the production UI's Zoo tab, then each habitat tab, returning to Zoo each time. Reset the view when available. Use two 45° clockwise actions per quarter turn. Capture the map at all four angles for each graphics setting. The reference daylight uses the existing hemisphere and sun with ACES exposure 1.08. Retain the same key direction and daylight plateau at the comparison tick. Record canvas dimensions, framing, game time, profile, asset failures, build identity and PNG digests. Keep dynamic contact sequences, save/reload checks and real-time performance samples separate from these 48 stills.

The initial GLB transfer totals exclude shared WebP maps. For 14 residents Low is 156,356 triangles and 2,059,290 compressed model bytes. High is 542,956 and 6,274,723. Actual startup traffic includes all fetched resources. Compare three cold and warm runs per scene and quality on the same renderer. Measure readiness, bytes and frame intervals separately from draw submissions. Retain at most a 10% regression against the equivalent earlier scene for the default profile and verify resource disposal after repeated transitions.
