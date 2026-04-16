import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Shadows } from '../../theme';
import Input from '../../components/ui/Input';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import { searchCrew, searchVendors } from '../../api/endpoints/search';
import { useAuthStore } from '../../stores/authStore';
import type { User } from '../../types/models';

type SearchType = 'crew' | 'vendor';

export default function SearchFilterScreen({ navigation }: any) {
  const userRole = useAuthStore((s) => s.user?.role);
  const [searchType, setSearchType] = useState<SearchType>('crew');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Filters
  const [nameQuery, setNameQuery] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [roleQuery, setRoleQuery] = useState('');
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');

  // Results
  const [results, setResults] = useState<User[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Debounced search
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      performSearch(1);
    }, 400);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [nameQuery, cityQuery, roleQuery, budgetMin, budgetMax, searchType]);

  const performSearch = async (pageNum: number = 1) => {
    if (userRole !== 'company') {
      return;
    }

    setLoading(true);
    try {
      const params: any = {
        page: pageNum,
        limit: 15,
      };

      if (searchType === 'crew') {
        if (nameQuery) params.name = nameQuery;
        if (cityQuery) params.city = cityQuery;
        if (roleQuery) params.skill = roleQuery;
        if (budgetMin) params.rateMin = parseInt(budgetMin, 10) * 100; // Convert to paise
        if (budgetMax) params.rateMax = parseInt(budgetMax, 10) * 100;

        const crewResults = await searchCrew(params);
        setResults(crewResults);
        setHasMore(crewResults.length >= 15);
      } else {
        if (nameQuery) params.companyName = nameQuery;
        if (cityQuery) params.city = cityQuery;
        if (roleQuery) params.type = roleQuery;
        if (budgetMin) params.rateMin = parseInt(budgetMin, 10) * 100;
        if (budgetMax) params.rateMax = parseInt(budgetMax, 10) * 100;

        const vendorResults = await searchVendors(params);
        setResults(vendorResults);
        setHasMore(vendorResults.length >= 15);
      }

      setPage(pageNum);
    } catch (error: any) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await performSearch(1);
    setRefreshing(false);
  };

  const handleLoadMore = () => {
    if (hasMore && !loading) {
      performSearch(page + 1);
    }
  };

  const handleBookUser = (user: User) => {
    navigation.navigate('BookingRequest', {
      targetUserId: user.id,
      targetUser: user,
    });
  };

  const handleViewProfile = (user: User) => {
    navigation.navigate('OtherUserProfile', {
      userId: user.id,
    });
  };

  const renderCrewCard = (user: User) => {
    const profile = user.individualProfile;
    if (!profile) return null;

    return (
      <View style={styles.resultCard}>
        <View style={styles.cardHeader}>
          <Avatar
            src={profile.avatarKey ?? undefined}
            name={profile.displayName}
            size="md"
          />
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle}>{profile.displayName}</Text>
            {profile.skills && profile.skills.length > 0 && (
              <Text style={styles.cardSubtitle} numberOfLines={1}>
                {profile.skills.slice(0, 2).join(', ')}
              </Text>
            )}
          </View>
          <TouchableOpacity
            style={styles.profileBtn}
            onPress={() => handleViewProfile(user)}
          >
            <Ionicons name="person-outline" size={16} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        {(profile.locationCity || profile.locationState) && (
          <View style={styles.detailRow}>
            <Ionicons name="location-outline" size={16} color={Colors.textTertiary} />
            <Text style={styles.detailText}>
              {[profile.locationCity, profile.locationState].filter(Boolean).join(', ')}
            </Text>
          </View>
        )}

        {profile.dailyBudget && (
          <View style={styles.detailRow}>
            <Ionicons name="cash-outline" size={16} color={Colors.textTertiary} />
            <Text style={styles.detailText}>
              ₹{(profile.dailyBudget / 100).toLocaleString('en-IN')}/day
            </Text>
          </View>
        )}

        {profile.bio && (
          <Text style={styles.bioText} numberOfLines={2}>
            {profile.bio}
          </Text>
        )}

        <View style={styles.cardActions}>
          <Button
            title="View Profile"
            onPress={() => handleViewProfile(user)}
            size="sm"
            fullWidth
            icon="person-outline"
          />
        </View>
      </View>
    );
  };

  const renderVendorCard = (user: User) => {
    const profile = user.vendorProfile;
    if (!profile) return null;

    return (
      <View style={styles.resultCard}>
        <View style={styles.cardHeader}>
          <Avatar
            src={profile.logoKey ?? undefined}
            name={profile.companyName}
            size="md"
          />
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle}>{profile.companyName}</Text>
            {profile.vendorServiceCategory && (
              <Text style={styles.cardSubtitle}>{profile.vendorServiceCategory}</Text>
            )}
          </View>
          <TouchableOpacity
            style={styles.profileBtn}
            onPress={() => handleViewProfile(user)}
          >
            <Ionicons name="person-outline" size={16} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        {(profile.locationCity || profile.locationState) && (
          <View style={styles.detailRow}>
            <Ionicons name="location-outline" size={16} color={Colors.textTertiary} />
            <Text style={styles.detailText}>
              {[profile.locationCity, profile.locationState].filter(Boolean).join(', ')}
            </Text>
          </View>
        )}

        {profile.isGstVerified && (
          <View style={styles.detailRow}>
            <Ionicons name="shield-checkmark-outline" size={16} color={Colors.success} />
            <Text style={[styles.detailText, { color: Colors.success }]}>
              GST Verified
            </Text>
          </View>
        )}

        <View style={styles.cardActions}>
          <Button
            title="View Profile"
            onPress={() => handleViewProfile(user)}
            size="sm"
            fullWidth
            icon="person-outline"
          />
        </View>
      </View>
    );
  };

  const renderResult = ({ item }: { item: User }) => {
    if (searchType === 'crew') {
      return renderCrewCard(item);
    }
    return renderVendorCard(item);
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.emptyState}>
        <Ionicons name="search-outline" size={64} color={Colors.textTertiary} />
        <Text style={styles.emptyTitle}>No results found</Text>
        <Text style={styles.emptySubtitle}>
          Try adjusting your search filters
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Search & Hire</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Search Type Toggle */}
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            searchType === 'crew' && styles.toggleButtonActive,
          ]}
          onPress={() => setSearchType('crew')}
        >
          <Ionicons
            name="people-outline"
            size={18}
            color={searchType === 'crew' ? Colors.surface : Colors.text}
          />
          <Text
            style={[
              styles.toggleText,
              searchType === 'crew' && styles.toggleTextActive,
            ]}
          >
            Crew
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.toggleButton,
            searchType === 'vendor' && styles.toggleButtonActive,
          ]}
          onPress={() => setSearchType('vendor')}
        >
          <Ionicons
            name="cube-outline"
            size={18}
            color={searchType === 'vendor' ? Colors.surface : Colors.text}
          />
          <Text
            style={[
              styles.toggleText,
              searchType === 'vendor' && styles.toggleTextActive,
            ]}
          >
            Vendors
          </Text>
        </TouchableOpacity>
      </View>

      {/* Filters */}
      <View style={styles.filtersContainer}>
        <Input
          label={searchType === 'crew' ? 'Name' : 'Company Name'}
          value={nameQuery}
          onChangeText={setNameQuery}
          placeholder={searchType === 'crew' ? 'Search by name...' : 'Search by company...'}
          leftIcon="search-outline"
        />

        <Input
          label="City"
          value={cityQuery}
          onChangeText={setCityQuery}
          placeholder="Mumbai, Delhi, etc."
          leftIcon="location-outline"
        />

        <Input
          label={searchType === 'crew' ? 'Role / Skill' : 'Category'}
          value={roleQuery}
          onChangeText={setRoleQuery}
          placeholder={searchType === 'crew' ? 'DOP, Director, etc.' : 'Camera, Lights, etc.'}
          leftIcon="briefcase-outline"
        />

        <View style={styles.budgetRow}>
          <View style={styles.halfWidth}>
            <Input
              label="Budget Min (₹)"
              value={budgetMin}
              onChangeText={setBudgetMin}
              placeholder="Min"
              keyboardType="numeric"
            />
          </View>
          <View style={styles.budgetGap} />
          <View style={styles.halfWidth}>
            <Input
              label="Budget Max (₹)"
              value={budgetMax}
              onChangeText={setBudgetMax}
              placeholder="Max"
              keyboardType="numeric"
            />
          </View>
        </View>
      </View>

      {/* Results */}
      <View style={styles.resultsContainer}>
        <View style={styles.resultsHeader}>
          <Text style={styles.resultsCount}>
            {results.length} result{results.length !== 1 ? 's' : ''} found
          </Text>
          {loading && (
            <ActivityIndicator size="small" color={Colors.primary} />
          )}
        </View>

        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          renderItem={renderResult}
          ListEmptyComponent={renderEmpty}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={Colors.primary}
            />
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.md,
  },
  headerTitle: {
    ...Typography.h3,
    color: Colors.text,
  },
  toggleContainer: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  toggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    borderRadius: Spacing.borderRadius,
    backgroundColor: Colors.surface,
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  toggleButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  toggleText: {
    ...Typography.bodyBold,
    color: Colors.text,
  },
  toggleTextActive: {
    color: Colors.surface,
  },
  filtersContainer: {
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  budgetRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  halfWidth: {
    flex: 1,
  },
  budgetGap: {
    width: Spacing.sm,
  },
  resultsContainer: {
    flex: 1,
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
  },
  resultsCount: {
    ...Typography.captionBold,
    color: Colors.textSecondary,
  },
  listContent: {
    padding: Spacing.screenPadding,
    paddingTop: 0,
    gap: Spacing.md,
  },
  resultCard: {
    backgroundColor: Colors.surface,
    borderRadius: Spacing.borderRadiusLg,
    padding: Spacing.lg,
    ...Shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  cardInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  cardTitle: {
    ...Typography.bodyBold,
    color: Colors.text,
    marginBottom: 2,
  },
  cardSubtitle: {
    ...Typography.small,
    color: Colors.textSecondary,
  },
  profileBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  detailText: {
    ...Typography.small,
    color: Colors.textSecondary,
    flex: 1,
  },
  bioText: {
    ...Typography.small,
    color: Colors.textTertiary,
    marginBottom: Spacing.md,
    lineHeight: 20,
  },
  cardActions: {
    marginTop: Spacing.md,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl,
  },
  emptyTitle: {
    ...Typography.h3,
    color: Colors.textSecondary,
    marginTop: Spacing.lg,
  },
  emptySubtitle: {
    ...Typography.body,
    color: Colors.textTertiary,
    marginTop: Spacing.sm,
    textAlign: 'center',
  },
});
