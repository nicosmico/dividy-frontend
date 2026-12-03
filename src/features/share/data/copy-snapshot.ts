import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { copySnapshotAsGroup, type Group, type Snapshot } from '@/domain';
import { groupKeys, useServices } from '@/features/groups/data';
import { track } from '@/lib/analytics';

const COPY_FAILED =
  'No pudimos crear la copia. Revisa el espacio de tu dispositivo e inténtalo de nuevo.';

/**
 * `copy(snapshot)` makes an editable copy of a snapshot as a new group of your
 * own (ADR 0013) and resolves with it, or with `null` after an error toast.
 * It carries over who you said you were in the snapshot (ADR 0007) to the
 * member of the copy, and leaves the snapshot (saved or not) untouched.
 */
export function useCopySnapshot() {
  const { repository, viewers, now, newId } = useServices();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (snapshot: Snapshot): Promise<Group | null> => {
      const result = copySnapshotAsGroup(snapshot, { newId, now: now() });
      if (!result.ok) {
        toast.error(result.error.message);
        return null;
      }
      const { group, memberIdMap } = result.value;
      try {
        await repository.save(group);
      } catch {
        toast.error(COPY_FAILED);
        return null;
      }
      // Best effort: failing to remember who you are only means being asked again.
      try {
        const choice = await viewers.get({
          kind: 'snapshot',
          id: snapshot.sourceGroupId,
        });
        const memberId =
          choice && 'memberId' in choice
            ? memberIdMap.get(choice.memberId)
            : undefined;
        if (choice && 'none' in choice) {
          await viewers.set({ kind: 'group', id: group.id }, choice);
        } else if (memberId) {
          await viewers.set({ kind: 'group', id: group.id }, { memberId });
        }
      } catch {
        // ignored on purpose
      }
      await queryClient.invalidateQueries({ queryKey: groupKeys.all });
      track('snapshot_copied');
      return group;
    },
  });

  return {
    copy: (snapshot: Snapshot) => mutation.mutateAsync(snapshot),
    isPending: mutation.isPending,
  };
}
