import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { TextInputInstance } from "react-native";
import { AppButton, AppHeader, Reward, Surface } from "./ui";
import { createBounty, listBoardBounties, listServiceTags, requestBountyClaim, type BoardBounty, type ServiceTag } from "../features/bounty/bountyRepository";
import { TagChips } from "./TagChips";
import type { AppColors } from "../theme";

function errorMessage(cause: unknown, fallback: string) {
  if (typeof cause === "object" && cause && "message" in cause && typeof cause.message === "string") return cause.message;
  return fallback;
}

type BoardResult = { userId: string; query: string; items: BoardBounty[]; loading: boolean; error: string | null; hasMore: boolean };

export function BoardScreen({ colors, onProfile, userId }: { colors: AppColors; onProfile: () => void; userId: string }) {
  const [search, setSearch] = useState("");
  const [cursor, setCursor] = useState<BoardBounty | null>(null);
  const [filters, setFilters] = useState<number[]>([]);
  const [draftTags, setDraftTags] = useState<number[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [catalog, setCatalog] = useState<ServiceTag[] | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogRetry, setCatalogRetry] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selected, setSelected] = useState<BoardBounty | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [materials, setMaterials] = useState("");
  const [estimatedMinutes, setEstimatedMinutes] = useState("60");
  const [address, setAddress] = useState("");
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const titleInputRef = useRef<TextInputInstance>(null);
  const descriptionInputRef = useRef<TextInputInstance>(null);
  const needsCatalog = showCreate || showFilters;
  const query = JSON.stringify([search, filters, refreshKey]);
  const [result, setResult] = useState<BoardResult>({ userId: "", query: "", items: [], loading: true, error: null, hasMore: false });
  const resultIsCurrent = result.userId === userId && result.query === query;

  useEffect(() => {
    if (!needsCatalog || catalog !== null) return;
    let active = true;
    listServiceTags().then((tags) => {
      if (active) setCatalog(tags);
    }).catch((cause: unknown) => {
      if (active) setCatalogError(errorMessage(cause, "Could not load tags."));
    });
    return () => { active = false; };
  }, [catalog, catalogRetry, needsCatalog]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      listBoardBounties({ search, cursor, userId, selectedTagIds: filters }).then((page) => {
        if (!active) return;
        setResult((current) => {
          const previous = cursor && current.userId === userId && current.query === query ? current.items : [];
          return { userId, query, items: [...previous, ...page.items], loading: false, error: null, hasMore: page.hasMore };
        });
      }).catch((cause: unknown) => {
        if (!active) return;
        setResult((current) => ({
          userId,
          query,
          items: cursor && current.userId === userId && current.query === query ? current.items : [],
          loading: false,
          error: errorMessage(cause, "Could not load bounties."),
          hasMore: false,
        }));
      });
    }, cursor ? 0 : 250);
    return () => { active = false; clearTimeout(timer); };
  }, [search, filters, cursor, query, userId]);

  const changeFilters = (ids: number[]) => {
    Keyboard.dismiss();
    setCursor(null);
    setFilters(ids);
  };

  const reload = () => {
    Keyboard.dismiss();
    setCursor(null);
    setRefreshKey((value) => value + 1);
  };

  const picker = (ids: number[], onChange: (ids: number[]) => void) => (
    catalogError && !catalog ? <View style={styles.tags}>
      <Text accessibilityRole="alert" style={{ color: colors.text }}>{catalogError}</Text>
      <AppButton colors={colors} label="Retry tags" secondary onPress={() => { setCatalogError(null); setCatalogRetry((value) => value + 1); }} />
    </View> : catalog === null ? <ActivityIndicator accessibilityLabel="Loading tags" color={colors.accent} /> :
      catalog.length === 0 ? <Text style={{ color: colors.muted }}>No service tags available.</Text> :
        <TagChips tags={catalog} colors={colors} selectedIds={ids} onToggle={(id) => onChange(ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id])} />
  );

  const visible = resultIsCurrent ? result : null;
  const items = visible?.items ?? [];
  const loading = !visible || visible.loading;
  const error = visible?.error ?? null;

  const submitCreate = async () => {
    if (createBusy) return;
    setCreateError(null);
    const minutes = Number(estimatedMinutes);
    if (title.trim().length < 5 || title.trim().length > 100) {
      setCreateError("Title must be 5 to 100 characters.");
      return;
    }
    if (description.trim().length < 20 || description.trim().length > 2000) {
      setCreateError("Description must be 20 to 2,000 characters.");
      return;
    }
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      setCreateError("Estimated time must be between 1 and 1,440 minutes.");
      return;
    }
    if (materials.length > 1000 || address.trim().length > 255) {
      setCreateError("Use up to 1,000 characters for materials and 255 for the meeting address.");
      return;
    }

    setCreateBusy(true);
    try {
      const bountyId = await createBounty({ title: title.trim(), description: description.trim(), materials: materials.trim(), estimatedMinutes: minutes, address: address.trim(), tagIds: draftTags });
      setShowCreate(false);
      setTitle("");
      setDescription("");
      setMaterials("");
      setEstimatedMinutes("60");
      setAddress("");
      setDraftTags([]);
      reload();
      Alert.alert("Bounty posted", `Your request was saved as bounty #${bountyId}.`);
    } catch (mutationError: unknown) {
      setCreateError(errorMessage(mutationError, "Bounty could not be posted. Your form has been kept."));
    } finally {
      setCreateBusy(false);
    }
  };

  const submitClaim = async () => {
    if (!selected || selected.posterId === userId || selected.status !== "POSTED" || claimBusy) return;
    setClaimError(null);
    setClaimBusy(true);
    try {
      const claimId = await requestBountyClaim(selected.id);
      Alert.alert("Claim request sent", `Your request was saved as claim #${claimId}.`);
      setSelected(null);
    } catch (mutationError: unknown) {
      setClaimError(mutationError instanceof Error ? mutationError.message : "The claim request failed. Try again.");
    } finally {
      setClaimBusy(false);
    }
  };

  return <View style={[styles.root, { backgroundColor: colors.background }]}>
    <AppHeader colors={colors} subtitle="Discover community requests" onProfile={onProfile} />
    <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Text style={{ color: colors.muted, fontSize: 18 }}>⌕</Text>
      <TextInput value={search} onChangeText={(value) => { setCursor(null); setSearch(value); }} placeholder="Search bounties by title" placeholderTextColor={colors.muted} returnKeyType="search" submitBehavior="blurAndSubmit" onSubmitEditing={Keyboard.dismiss} accessibilityLabel="Search bounties" style={[styles.searchInput, { color: colors.text }]} />
      {search ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" style={styles.clear} onPress={() => { Keyboard.dismiss(); setCursor(null); setSearch(""); }}><Text style={{ color: colors.muted, fontSize: 18 }}>×</Text></Pressable> : null}
    </View>
    <View style={styles.createRow}>
      <View style={styles.action}><AppButton colors={colors} label={filters.length ? `Filter by tags (${filters.length})` : "Filter by tags"} secondary onPress={() => { Keyboard.dismiss(); setShowFilters(true); }} /></View>
      <View style={styles.action}><AppButton colors={colors} label="Post a bounty" onPress={() => { Keyboard.dismiss(); setCreateError(null); setShowCreate(true); }} /></View>
    </View>
    <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}>
      {filters.length ? <View style={styles.tags}>
        <TagChips tags={(catalog ?? []).filter((tag) => filters.includes(tag.tag_id))} colors={colors} selectedIds={filters} action="Remove" onToggle={(id) => changeFilters(filters.filter((item) => item !== id))} />
        <AppButton colors={colors} label="Clear tags" secondary onPress={() => changeFilters([])} />
      </View> : null}
      {loading && !items.length ? <View style={styles.state}><ActivityIndicator color={colors.accent} /><Text style={{ color: colors.muted }}>Loading bounties…</Text></View> : null}
      {error ? <Surface colors={colors} style={styles.stateCard}>
        <Text style={[styles.stateTitle, { color: colors.text }]}>Bounties could not be loaded</Text>
        <Text accessibilityRole="alert" style={{ color: colors.muted, lineHeight: 20 }}>{error}</Text>
        <AppButton colors={colors} label="Retry" secondary onPress={reload} />
      </Surface> : null}
      {!loading && !error && !items.length ? <Surface colors={colors} style={styles.stateCard}>
        <Text style={{ fontSize: 32 }}>✦</Text>
        <Text style={[styles.stateTitle, { color: colors.text }]}>{search.trim() || filters.length ? "No matching bounties" : "No bounties to show"}</Text>
        <Text style={{ color: colors.muted, textAlign: "center", lineHeight: 20 }}>Refresh the board or change your title search or tags.</Text>
        <AppButton colors={colors} label="Refresh" secondary onPress={reload} />
      </Surface> : null}
      {items.map((bounty) => <Pressable key={bounty.id} accessibilityRole="button" accessibilityLabel={`View bounty: ${bounty.title}`} onPress={() => { Keyboard.dismiss(); setClaimError(null); setSelected(bounty); }}>
        <Surface colors={colors} style={styles.card}>
          <View style={styles.cardTop}><Text style={[styles.status, { color: colors.accentStrong, backgroundColor: colors.accentSoft }]}>{bounty.status}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{bounty.estimatedMinutes ? `${bounty.estimatedMinutes} min` : "Community request"}</Text></View>
          <Text style={[styles.title, { color: colors.text }]}>{bounty.title}</Text>
          <Text numberOfLines={3} style={{ color: colors.muted, lineHeight: 20 }}>{bounty.description}</Text>
          <TagChips tags={bounty.tags} colors={colors} />
          <View style={[styles.divider, { backgroundColor: colors.line }]} />
          <View style={styles.cardBottom}><Text style={{ color: colors.muted }}>By {bounty.poster ?? "Community member"}</Text><Reward colors={colors} xp={bounty.rewardPoints} /></View>
        </Surface>
      </Pressable>)}
      {loading && items.length ? <ActivityIndicator color={colors.accent} style={{ margin: 10 }} /> : null}
      {!loading && !error && visible?.hasMore ? <AppButton colors={colors} label="Load more" secondary onPress={() => { Keyboard.dismiss(); setResult((current) => ({ ...current, loading: true })); setCursor(items[items.length - 1]); }} /> : null}
    </ScrollView>

    <Modal visible={showFilters} animationType="slide" transparent onRequestClose={() => setShowFilters(false)}>
      <View style={styles.backdrop}><View style={[styles.sheet, { backgroundColor: colors.background }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Filter by tags</Text>
        <Text style={{ color: colors.muted }}>Show bounties that match the title search and any selected tag.</Text>
        <ScrollView keyboardShouldPersistTaps="handled">{picker(filters, changeFilters)}</ScrollView>
        <AppButton colors={colors} label="Done" onPress={() => setShowFilters(false)} />
      </View></View>
    </Modal>
    <Modal visible={selected !== null} animationType="slide" transparent onRequestClose={() => setSelected(null)}>
      <View style={styles.backdrop}><View style={[styles.sheet, { backgroundColor: colors.background }]}>
        <View style={[styles.handle, { backgroundColor: colors.line }]} />
        <View style={styles.sheetHeading}><View style={{ flex: 1 }}><Text style={[styles.title, { color: colors.text }]}>{selected?.title}</Text><Text style={{ color: colors.accentStrong, marginTop: 6 }}>{selected?.status}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Close bounty details" onPress={() => setSelected(null)} style={[styles.close, { backgroundColor: colors.surfaceAlt }]}><Text style={{ color: colors.text, fontSize: 20 }}>×</Text></Pressable></View>
        <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 12 }}>
          <Text style={{ color: colors.text, lineHeight: 23 }}>{selected?.description}</Text>
          {selected ? <TagChips tags={selected.tags} colors={colors} /> : null}
          {selected?.materials ? <View><Text style={[styles.detailLabel, { color: colors.muted }]}>MATERIALS</Text><Text style={{ color: colors.text, lineHeight: 22 }}>{selected.materials}</Text></View> : null}
          <View style={styles.detailRow}><Text style={{ color: colors.muted }}>Posted by</Text><Text style={{ color: colors.text }}>{selected?.poster ?? "Community member"}</Text></View>
          {selected?.estimatedMinutes ? <View style={styles.detailRow}><Text style={{ color: colors.muted }}>Estimated time</Text><Text style={{ color: colors.text }}>{selected.estimatedMinutes} minutes</Text></View> : null}
          <Text style={{ color: colors.muted }}>Address details are not displayed in the public board.</Text>
          <Reward colors={colors} xp={selected?.rewardPoints ?? 0} />
          {claimError ? <Text accessibilityRole="alert" style={{ color: "#E07B70", lineHeight: 20 }}>{claimError}</Text> : null}
          {selected && selected.posterId !== userId && selected.status === "POSTED" ? <AppButton colors={colors} label={claimBusy ? "Sending request…" : "Request to claim"} secondary disabled={claimBusy} onPress={() => { void submitClaim(); }} /> : null}
        </ScrollView>
      </View></View>
    </Modal>

    <Modal visible={showCreate} animationType="slide" transparent onRequestClose={() => setShowCreate(false)}>
      <View style={styles.backdrop}><ScrollView style={[styles.createSheet, { backgroundColor: colors.background }]} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.createContent}>
        <View style={[styles.handle, { backgroundColor: colors.line }]} />
        <View style={styles.sheetHeading}><Text style={[styles.title, { color: colors.text, flex: 1 }]}>Post a bounty</Text><Pressable accessibilityRole="button" accessibilityLabel="Close bounty form" onPress={() => setShowCreate(false)} style={[styles.close, { backgroundColor: colors.surfaceAlt }]}><Text style={{ color: colors.text, fontSize: 20 }}>×</Text></Pressable></View>
        <Text style={{ color: colors.muted, lineHeight: 20 }}>The database assigns the authenticated account as poster and applies the project&apos;s XP reward rule.</Text>
        <TextInput ref={titleInputRef} accessibilityLabel="Bounty title" maxLength={100} returnKeyType="next" onSubmitEditing={() => descriptionInputRef.current?.focus()} value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor={colors.muted} style={[styles.formInput, { color: colors.text, borderColor: colors.line, backgroundColor: colors.surface }]} />
        <TextInput ref={descriptionInputRef} accessibilityLabel="Bounty description" maxLength={2000} multiline submitBehavior="newline" value={description} onChangeText={setDescription} placeholder="Describe the help you need" placeholderTextColor={colors.muted} style={[styles.formInput, styles.multiline, { color: colors.text, borderColor: colors.line, backgroundColor: colors.surface }]} />
        <TextInput accessibilityLabel="Materials" maxLength={1000} multiline submitBehavior="newline" value={materials} onChangeText={setMaterials} placeholder="Materials or requirements (optional)" placeholderTextColor={colors.muted} style={[styles.formInput, styles.multiline, { color: colors.text, borderColor: colors.line, backgroundColor: colors.surface }]} />
        <TextInput accessibilityLabel="Estimated minutes" keyboardType="number-pad" value={estimatedMinutes} onChangeText={setEstimatedMinutes} placeholder="Estimated minutes" placeholderTextColor={colors.muted} style={[styles.formInput, { color: colors.text, borderColor: colors.line, backgroundColor: colors.surface }]} />
        <TextInput accessibilityLabel="Private address" maxLength={300} returnKeyType="done" onSubmitEditing={() => { void submitCreate(); }} value={address} onChangeText={setAddress} placeholder="Meeting address (private until authorized)" placeholderTextColor={colors.muted} style={[styles.formInput, { color: colors.text, borderColor: colors.line, backgroundColor: colors.surface }]} />
        <Text accessibilityRole="header" style={{ color: colors.text, fontWeight: "700" }}>Service tags (optional)</Text>
        {picker(draftTags, (ids) => { Keyboard.dismiss(); setDraftTags(ids); })}
        {draftTags.length ? <AppButton colors={colors} label="Clear selected tags" secondary onPress={() => { Keyboard.dismiss(); setDraftTags([]); }} /> : null}
        {createError ? <Text accessibilityRole="alert" style={{ color: "#E07B70", lineHeight: 20 }}>{createError}</Text> : null}
        <AppButton colors={colors} label={createBusy ? "Posting…" : "Post bounty"} disabled={createBusy} onPress={() => { void submitCreate(); }} />
      </ScrollView></View>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1 }, searchBox: { minHeight: 46, borderWidth: 1, borderRadius: 12, marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8 }, createRow: { flexDirection: "row", paddingHorizontal: 16, paddingBottom: 12, gap: 8 }, action: { flex: 1 },
  clear: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }, tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 9, fontSize: 14 }, list: { paddingHorizontal: 16, paddingBottom: 20, gap: 10 }, card: { gap: 10, padding: 14 }, cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, status: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, fontSize: 11, fontWeight: "700", overflow: "hidden" }, title: { fontSize: 18, fontWeight: "800", lineHeight: 24 }, divider: { height: 1, marginTop: 2 }, cardBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  state: { alignItems: "center", justifyContent: "center", padding: 32, gap: 12 }, stateCard: { alignItems: "center", gap: 12, padding: 22 }, stateTitle: { fontSize: 18, fontWeight: "800", textAlign: "center" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" }, sheet: { maxHeight: "88%", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 20, gap: 16 }, createSheet: { maxHeight: "92%", flexGrow: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24 }, createContent: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 24, gap: 12 }, handle: { width: 40, height: 4, borderRadius: 4, alignSelf: "center" }, sheetHeading: { flexDirection: "row", alignItems: "flex-start", gap: 12 }, close: { height: 44, width: 44, alignItems: "center", justifyContent: "center", borderRadius: 22 }, detailLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.4, marginBottom: 5 }, detailRow: { flexDirection: "row", justifyContent: "space-between", gap: 12 }, formInput: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 15 }, multiline: { minHeight: 100, textAlignVertical: "top", paddingTop: 11 },
});
