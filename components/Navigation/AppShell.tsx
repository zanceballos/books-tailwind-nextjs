import React, { useEffect, useRef, useState, type ReactNode } from "react";
import NextLink from "next/link";
import { useRouter } from "next/router";
import {
  Avatar,
  Box,
  Button,
  CloseButton,
  Divider,
  Drawer,
  DrawerContent,
  DrawerOverlay,
  Flex,
  HStack,
  Icon,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Kbd,
  Menu,
  MenuButton,
  MenuDivider,
  MenuItem,
  MenuList,
  Text,
  Tooltip,
  useDisclosure,
  VStack,
} from "@chakra-ui/react";
import {
  FiCalendar,
  FiCompass,
  FiHeadphones,
  FiHeart,
  FiHome,
  FiInfo,
  FiKey,
  FiLayers,
  FiLogIn,
  FiLogOut,
  FiMenu,
  FiMessageCircle,
  FiMoon,
  FiSearch,
  FiSun,
  FiTrendingUp,
  FiUserPlus,
  FiUsers,
  FiZap,
} from "react-icons/fi";
import { db } from "../../config/firebase";
import { useAuth } from "../../service/AuthService";
import { useReaderStore } from "../../hooks/useReaderStore";
import { EDITORIAL_TOKENS } from "../../theme/editorialTheme";
import { UnderDevelopmentModal } from "../UnderDevelopmentModal";
import { BookifyOwl } from "../mascots/BookifyOwl";
import { useEditorialTheme } from "../ui/ThemeProvider";
import { trackSearchQuery } from "../../lib/activityTracker";

interface NavLinkItem {
  name: string;
  href: string;
  icon: React.ElementType;
  badge?: number;
  match?: (pathname: string, asPath: string) => boolean;
}

function BrandWordmark({ onClick }: { onClick?: () => void }) {
  return (
    <HStack
      as={NextLink}
      href="/"
      onClick={onClick}
      spacing={2.5}
      align="center"
      _hover={{ opacity: 0.92 }}
    >
      <Box
        borderRadius="10px"
        boxShadow="0 4px 12px rgba(109, 59, 99, 0.28)"
        lineHeight={0}
      >
        <BookifyOwl variant="emblem" size={36} ariaLabel="JawaShelf logo" />
      </Box>
      <Box lineHeight="1">
        <Text
          fontFamily={EDITORIAL_TOKENS.fonts.display}
          fontWeight={700}
          fontSize="22px"
          letterSpacing="-0.03em"
          color={EDITORIAL_TOKENS.colors.ink}
        >
          JawaShelf
        </Text>
      </Box>
    </HStack>
  );
}

interface SidebarRailProps {
  onClose?: () => void;
  userDisplayName: string | null;
  userEmail: string | null;
  userPhotoUrl: string | null;
  isSignedIn: boolean;
  onLogout: () => void;
  onOpenWipFeature: (name: string, description: string) => void;
  showThemeSwitch?: boolean;
}

function SidebarRail({
  onClose,
  userDisplayName,
  userEmail,
  userPhotoUrl,
  isSignedIn,
  onLogout,
  onOpenWipFeature,
  showThemeSwitch = false,
}: SidebarRailProps) {
  const router = useRouter();
  const { shelfCounts, favouriteCount } = useReaderStore();
  const { isDark, mounted, toggleTheme } = useEditorialTheme();

  const discoverLinks: NavLinkItem[] = [
    {
      name: "Home",
      href: "/",
      icon: FiHome,
      match: (p) => p === "/",
    },
    {
      name: "Explore",
      href: "/explore",
      icon: FiCompass,
      match: (p, asPath) =>
        p === "/explore" && !(router.isReady && asPath.includes("mode=vibe")),
    },
    {
      name: "Trending",
      href: "/trending",
      icon: FiTrendingUp,
      match: (p) => p === "/trending",
    },
    {
      name: "Jawa AI Search",
      href: "/explore?mode=vibe",
      icon: FiMessageCircle,
      match: (p, asPath) =>
        p.startsWith("/jawa-search") ||
        (router.isReady && asPath.includes("mode=vibe")),
    },
  ];

  const libraryLinks: NavLinkItem[] = [
    {
      name: "Bookshelves",
      href: "/bookshelves/all",
      icon: FiLayers,
      badge: shelfCounts.total > 0 ? shelfCounts.total : undefined,
      match: (p) => p.startsWith("/bookshelves"),
    },
    {
      name: "Favourites",
      href: "/favourites",
      icon: FiHeart,
      badge: favouriteCount > 0 ? favouriteCount : undefined,
      match: (p) => p.startsWith("/favourites"),
    },
    {
      name: "Reading Schedule",
      href: "/schedule",
      icon: FiCalendar,
      match: (p) => p === "/schedule" || p === "/reading-schedule",
    },
    {
      name: "Wrapped Review",
      href: "/wrapped",
      icon: FiZap,
      match: (p) => p === "/wrapped",
    },
  ];

  const generalLinks: NavLinkItem[] = [
    {
      name: "About",
      href: "/About",
      icon: FiInfo,
      match: (p) => p.toLowerCase() === "/about",
    },
  ];

  const renderSection = (label: string, items: NavLinkItem[]) => (
    <Box mb={5}>
      <Text
        px={3.5}
        mb={2}
        fontSize="11px"
        fontWeight={600}
        letterSpacing="0.09em"
        textTransform="uppercase"
        color={EDITORIAL_TOKENS.colors.inkSubtle}
      >
        {label}
      </Text>
      <VStack spacing={1} align="stretch">
        {items.map((item) => {
          const isActive = item.match
            ? item.match(router.pathname, router.asPath)
            : router.pathname === item.href;

          return (
            <Flex
              key={item.name}
              as={NextLink}
              href={item.href}
              onClick={onClose}
              align="center"
              justify="space-between"
              px={3.5}
              py={2.5}
              borderRadius="999px"
              fontSize="14px"
              fontWeight={isActive ? 600 : 500}
              bg={isActive ? EDITORIAL_TOKENS.colors.inkBtnBg : "transparent"}
              color={
                isActive
                  ? EDITORIAL_TOKENS.colors.inkBtnText
                  : EDITORIAL_TOKENS.colors.ink
              }
              transition="all 0.16s ease"
              _hover={{
                bg: isActive
                  ? EDITORIAL_TOKENS.colors.inkBtnBg
                  : EDITORIAL_TOKENS.colors.surfaceHover,
              }}
            >
              <HStack spacing={3}>
                <Icon
                  as={item.icon}
                  boxSize={4}
                  color={
                    isActive
                      ? EDITORIAL_TOKENS.colors.inkBtnText
                      : EDITORIAL_TOKENS.colors.inkMuted
                  }
                />
                <Text>{item.name}</Text>
              </HStack>

              {typeof item.badge === "number" && (
                <Text
                  as="span"
                  fontSize="11px"
                  fontWeight={600}
                  color={
                    isActive
                      ? EDITORIAL_TOKENS.colors.inkBtnText
                      : EDITORIAL_TOKENS.colors.inkMuted
                  }
                  opacity={isActive ? 0.85 : 1}
                >
                  {item.badge}
                </Text>
              )}
            </Flex>
          );
        })}
      </VStack>
    </Box>
  );

  return (
    <Flex
      direction="column"
      h="100%"
      bg={EDITORIAL_TOKENS.colors.surface}
      borderRight="1px solid"
      borderColor={EDITORIAL_TOKENS.colors.border}
      px={4}
      py={5}
      justify="space-between"
      overflowY="auto"
    >
      <Box>
        <Flex align="center" justify="space-between" px={2} mb={7}>
          <BrandWordmark onClick={onClose} />
          {onClose && (
            <CloseButton
              display={{ base: "flex", lg: "none" }}
              onClick={onClose}
              color={EDITORIAL_TOKENS.colors.inkMuted}
            />
          )}
        </Flex>

        {renderSection("Discover", discoverLinks)}
        {renderSection("My Library", libraryLinks)}
        {renderSection("General", generalLinks)}

        {/* Upcoming WIP Feature Triggers */}
        <Box mb={5}>
          <Text
            px={3.5}
            mb={2}
            fontSize="11px"
            fontWeight={600}
            letterSpacing="0.09em"
            textTransform="uppercase"
            color={EDITORIAL_TOKENS.colors.inkSubtle}
          >
            Coming Soon
          </Text>
          <VStack spacing={1} align="stretch">
            {[
              {
                name: "Reading Friends",
                icon: FiUsers,
                desc: "Follow friends' reading progress, exchange chapter notes, and build cozy reading circles together.",
              },
              {
                name: "Audio Previews",
                icon: FiHeadphones,
                desc: "Listen to curated reading soundtracks and short chapter previews right alongside each book.",
              },
            ].map((wip) => (
              <Flex
                key={wip.name}
                as="button"
                type="button"
                onClick={() => {
                  onOpenWipFeature(wip.name, wip.desc);
                  if (onClose) onClose();
                }}
                align="center"
                justify="space-between"
                px={3.5}
                py={2}
                borderRadius="999px"
                fontSize="13px"
                fontWeight={500}
                color={EDITORIAL_TOKENS.colors.inkMuted}
                transition="all 0.16s ease"
                _hover={{
                  bg: EDITORIAL_TOKENS.colors.surfaceHover,
                  color: EDITORIAL_TOKENS.colors.ink,
                }}
              >
                <HStack spacing={3}>
                  <Icon as={wip.icon} boxSize={4} />
                  <Text>{wip.name}</Text>
                </HStack>
                <Text
                  as="span"
                  fontSize="10px"
                  fontWeight={600}
                  letterSpacing="0.04em"
                  textTransform="uppercase"
                  color={EDITORIAL_TOKENS.colors.accent}
                >
                  Soon
                </Text>
              </Flex>
            ))}
          </VStack>
        </Box>
      </Box>

      {/* Account Footer & Mobile Theme Toggle */}
      <Box pt={4}>
        {showThemeSwitch && (
          <Button
            size="sm"
            w="100%"
            mb={3}
            variant="editorialOutline"
            justifyContent="space-between"
            onClick={toggleTheme}
            leftIcon={
              <Icon as={mounted && isDark ? FiSun : FiMoon} boxSize={3.5} />
            }
          >
            <Text as="span" fontSize="xs">
              {mounted && isDark ? "Light Paper Mode" : "Dark Aubergine Mode"}
            </Text>
          </Button>
        )}

        <Divider borderColor={EDITORIAL_TOKENS.colors.border} mb={4} />
        {isSignedIn ? (
          <Box
            bg={EDITORIAL_TOKENS.colors.surfaceElevated}
            border="1px solid"
            borderColor={EDITORIAL_TOKENS.colors.border}
            borderRadius="14px"
            p={3}
          >
            <HStack spacing={3} mb={2.5}>
              <Avatar
                size="sm"
                name={userDisplayName || userEmail || "Reader"}
                src={userPhotoUrl || undefined}
                bg={EDITORIAL_TOKENS.colors.accent}
                color={EDITORIAL_TOKENS.colors.accentInk}
              />
              <Box minW={0} flex={1}>
                <Text
                  fontSize="xs"
                  fontWeight={600}
                  color={EDITORIAL_TOKENS.colors.ink}
                  noOfLines={1}
                >
                  {userDisplayName || "JawaShelf Reader"}
                </Text>
                <Text
                  fontSize="11px"
                  color={EDITORIAL_TOKENS.colors.inkMuted}
                  noOfLines={1}
                >
                  {userEmail}
                </Text>
              </Box>
            </HStack>
            <Button
              size="xs"
              w="100%"
              variant="editorialOutline"
              leftIcon={<Icon as={FiLogOut} boxSize={3} />}
              onClick={() => {
                onLogout();
                if (onClose) onClose();
              }}
            >
              Sign Out
            </Button>
          </Box>
        ) : (
          <VStack spacing={2} align="stretch">
            <Button
              as={NextLink}
              href="/account/login"
              onClick={onClose}
              size="sm"
              variant="editorial"
              leftIcon={<Icon as={FiLogIn} boxSize={3.5} />}
            >
              Sign In
            </Button>
            <Button
              as={NextLink}
              href="/account/register"
              onClick={onClose}
              size="sm"
              variant="editorialOutline"
              leftIcon={<Icon as={FiUserPlus} boxSize={3.5} />}
            >
              Create Account
            </Button>
          </VStack>
        )}
      </Box>
    </Flex>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { currentUser, logout, changePassword } = useAuth();
  const { streaks } = useReaderStore();
  const { isDark, mounted, toggleTheme } = useEditorialTheme();
  const router = useRouter();

  const [userProfile, setUserProfile] = useState<{
    username?: string;
    email?: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAiSearch, setIsAiSearch] = useState(false);
  const [wipModal, setWipModal] = useState<{
    open: boolean;
    name?: string;
    description?: string;
  }>({ open: false });
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const openWipFeature = (name: string, description: string) => {
    setWipModal({ open: true, name, description });
  };

  useEffect(() => {
    let active = true;
    setUserProfile(null);
    if (currentUser && db) {
      db.collection("users")
        .doc(currentUser.uid)
        .get()
        .then((doc) => {
          if (active && doc.exists) {
            const raw = doc.data();
            if (raw) {
              setUserProfile({
                username:
                  typeof raw.displayName === "string" && raw.displayName
                    ? raw.displayName
                    : typeof raw.username === "string"
                    ? raw.username
                    : undefined,
                email: typeof raw.email === "string" ? raw.email : undefined,
              });
            }
          }
        })
        .catch(() => {
          if (active) setUserProfile(null);
        });
    }
    return () => {
      active = false;
    };
  }, [currentUser]);

  // Global Cmd+K / Ctrl+K shortcut focuses search bar
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchQuery.trim();
    if (!cleaned) return;
    trackSearchQuery(cleaned, { source: isAiSearch ? "jawa" : "search" });
    if (isAiSearch) {
      router.push(`/jawa-search/${encodeURIComponent(cleaned)}`);
    } else {
      router.push(`/search/books/${encodeURIComponent(cleaned)}`);
    }
  };

  const userDisplayName =
    userProfile?.username || currentUser?.displayName || null;
  const userEmail = currentUser?.email || userProfile?.email || null;
  const userPhotoUrl = currentUser?.photoURL || null;

  const handleLogout = async () => {
    try {
      await logout();
      router.push("/");
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  return (
    <Box minH="100vh" bg={EDITORIAL_TOKENS.colors.canvas}>
      {/* Desktop Left Navigation Rail */}
      <Box
        display={{ base: "none", lg: "block" }}
        w="256px"
        pos="fixed"
        top={0}
        left={0}
        bottom={0}
        zIndex={30}
      >
        <SidebarRail
          userDisplayName={userDisplayName}
          userEmail={userEmail}
          userPhotoUrl={userPhotoUrl}
          isSignedIn={Boolean(currentUser)}
          onLogout={handleLogout}
          onOpenWipFeature={openWipFeature}
        />
      </Box>

      {/* Mobile Navigation Drawer */}
      <Drawer isOpen={isOpen} placement="left" onClose={onClose} size="xs">
        <DrawerOverlay />
        <DrawerContent maxW="280px" bg={EDITORIAL_TOKENS.colors.surface}>
          <SidebarRail
            onClose={onClose}
            userDisplayName={userDisplayName}
            userEmail={userEmail}
            userPhotoUrl={userPhotoUrl}
            isSignedIn={Boolean(currentUser)}
            onLogout={handleLogout}
            onOpenWipFeature={openWipFeature}
            showThemeSwitch
          />
        </DrawerContent>
      </Drawer>

      {/* Main Column */}
      <Box
        ml={{ base: 0, lg: "256px" }}
        minH="100vh"
        display="flex"
        flexDirection="column"
      >
        {/* Sticky Top Bar */}
        <Box
          as="header"
          position="sticky"
          top={0}
          zIndex={20}
          bg={EDITORIAL_TOKENS.colors.headerBg}
          backdropFilter="blur(10px)"
          borderBottom="1px solid"
          borderColor={EDITORIAL_TOKENS.colors.border}
          px={{ base: 4, md: 7 }}
          py={3}
        >
          <Flex
            align="center"
            justify="space-between"
            gap={3}
            maxW="1360px"
            mx="auto"
          >
            <HStack spacing={2.5} flex={1} maxW="620px">
              <IconButton
                display={{ base: "flex", lg: "none" }}
                aria-label="Open navigation"
                icon={<Icon as={FiMenu} boxSize={5} />}
                variant="editorialOutline"
                size="sm"
                onClick={onOpen}
              />

              <Box
                as={NextLink}
                href="/"
                display={{ base: "inline-flex", lg: "none" }}
                flexShrink={0}
                aria-label="JawaShelf Home"
              >
                <BookifyOwl variant="emblem" size={32} ariaLabel="JawaShelf" />
              </Box>

              <Box as="form" onSubmit={handleSearchSubmit} flex={1}>
                <InputGroup size="md">
                  <InputLeftElement pointerEvents="none" pl={1}>
                    <Icon
                      as={FiSearch}
                      color={
                        isAiSearch
                          ? EDITORIAL_TOKENS.colors.accent
                          : EDITORIAL_TOKENS.colors.inkMuted
                      }
                      boxSize={4}
                    />
                  </InputLeftElement>

                  <Input
                    ref={searchInputRef}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      isAiSearch
                        ? "Ask Jawa a mood: cozy rainy-day mystery..."
                        : "Search titles, authors, ISBN, or moods..."
                    }
                    bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                    borderColor={EDITORIAL_TOKENS.colors.border}
                    color={EDITORIAL_TOKENS.colors.ink}
                    borderRadius="full"
                    fontSize="sm"
                    pr={{ base: "78px", md: "132px" }}
                    _placeholder={{ color: EDITORIAL_TOKENS.colors.inkSubtle }}
                    _hover={{ borderColor: EDITORIAL_TOKENS.colors.borderStrong }}
                    _focus={{
                      borderColor: EDITORIAL_TOKENS.colors.accent,
                      boxShadow: "none",
                    }}
                    _focusVisible={{
                      borderColor: EDITORIAL_TOKENS.colors.accent,
                      boxShadow: "none",
                    }}
                  />

                  <InputRightElement width="auto" pr={1.5}>
                    <HStack spacing={1.5}>
                      <Tooltip
                        label={
                          isAiSearch
                            ? "Jawa AI Mood Search active"
                            : "Switch to Jawa AI Mood Search"
                        }
                      >
                        <Button
                          size="xs"
                          borderRadius="full"
                          variant={isAiSearch ? "editorial" : "ghost"}
                          color={
                            isAiSearch
                              ? EDITORIAL_TOKENS.colors.accentInk
                              : EDITORIAL_TOKENS.colors.inkMuted
                          }
                          onClick={() => setIsAiSearch((prev) => !prev)}
                          px={2.5}
                        >
                          Jawa
                        </Button>
                      </Tooltip>

                      <HStack
                        spacing={0.5}
                        display={{ base: "none", md: "flex" }}
                        pr={1}
                      >
                        <Kbd
                          bg={EDITORIAL_TOKENS.colors.surface}
                          borderColor={EDITORIAL_TOKENS.colors.border}
                          color={EDITORIAL_TOKENS.colors.inkMuted}
                          fontSize="10px"
                        >
                          ⌘K
                        </Kbd>
                      </HStack>
                    </HStack>
                  </InputRightElement>
                </InputGroup>
              </Box>
            </HStack>

            {/* Right Utility Controls */}
            <HStack spacing={2}>
              <Tooltip label="Your weekly reading schedule & streak">
                <Button
                  as={NextLink}
                  href="/schedule"
                  size="sm"
                  borderRadius="full"
                  bg={EDITORIAL_TOKENS.colors.apricotSoft}
                  color={EDITORIAL_TOKENS.colors.apricotInk}
                  border="1px solid"
                  borderColor={EDITORIAL_TOKENS.colors.apricotBorder}
                  _hover={{ bg: EDITORIAL_TOKENS.colors.apricotSoftHover }}
                  leftIcon={<Icon as={FiZap} boxSize={3.5} />}
                  px={3.5}
                >
                  <Text as="span" display={{ base: "none", sm: "inline" }}>
                    {streaks.currentDayStreak > 0
                      ? `${streaks.currentDayStreak}-day streak`
                      : `${streaks.currentWeekCompletedCount}/7 this week`}
                  </Text>
                  <Text as="span" display={{ base: "inline", sm: "none" }}>
                    {streaks.currentDayStreak}d
                  </Text>
                </Button>
              </Tooltip>

              <Tooltip
                label={
                  mounted && isDark
                    ? "Switch to Light Mode"
                    : "Switch to Dark Mode"
                }
              >
                <IconButton
                  aria-label={
                    mounted && isDark
                      ? "Switch to Light Mode"
                      : "Switch to Dark Mode"
                  }
                  size="sm"
                  isRound
                  variant="editorialOutline"
                  color={EDITORIAL_TOKENS.colors.ink}
                  icon={
                    <Icon
                      as={mounted && isDark ? FiSun : FiMoon}
                      boxSize={4}
                    />
                  }
                  onClick={toggleTheme}
                />
              </Tooltip>

              {currentUser ? (
                <Menu placement="bottom-end">
                  <MenuButton
                    as={Button}
                    variant="editorialOutline"
                    size="sm"
                    borderRadius="full"
                    px={2}
                    pr={3}
                  >
                    <HStack spacing={2}>
                      <Avatar
                        size="xs"
                        name={userDisplayName || userEmail || "Reader"}
                        src={userPhotoUrl || undefined}
                        bg={EDITORIAL_TOKENS.colors.accent}
                        color={EDITORIAL_TOKENS.colors.accentInk}
                      />
                      <Text
                        fontSize="xs"
                        fontWeight={600}
                        display={{ base: "none", md: "block" }}
                        maxW="120px"
                        noOfLines={1}
                      >
                        {userDisplayName || "Account"}
                      </Text>
                    </HStack>
                  </MenuButton>
                  <MenuList
                    bg={EDITORIAL_TOKENS.colors.surfaceElevated}
                    borderColor={EDITORIAL_TOKENS.colors.border}
                    boxShadow={EDITORIAL_TOKENS.shadows.card}
                    fontSize="sm"
                  >
                    <Box px={3} py={2}>
                      <Text fontWeight={600} color={EDITORIAL_TOKENS.colors.ink}>
                        {userDisplayName || "JawaShelf Reader"}
                      </Text>
                      <Text
                        fontSize="xs"
                        color={EDITORIAL_TOKENS.colors.inkMuted}
                      >
                        {userEmail}
                      </Text>
                    </Box>
                    <MenuDivider borderColor={EDITORIAL_TOKENS.colors.border} />
                    <MenuItem
                      as={NextLink}
                      href="/account"
                      icon={<Icon as={FiZap} />}
                    >
                      Account &amp; Wrapped Vault
                    </MenuItem>
                    <MenuItem
                      as={NextLink}
                      href="/bookshelves/all"
                      icon={<Icon as={FiLayers} />}
                    >
                      My Bookshelves
                    </MenuItem>
                    <MenuItem
                      as={NextLink}
                      href="/favourites"
                      icon={<Icon as={FiHeart} />}
                    >
                      Favourites
                    </MenuItem>
                    <MenuItem
                      icon={<Icon as={FiKey} />}
                      onClick={() => {
                        if (userEmail) changePassword(userEmail);
                      }}
                    >
                      Reset Password
                    </MenuItem>
                    <MenuDivider borderColor={EDITORIAL_TOKENS.colors.border} />
                    <MenuItem
                      icon={<Icon as={FiLogOut} />}
                      color={EDITORIAL_TOKENS.colors.accent}
                      onClick={handleLogout}
                    >
                      Sign Out
                    </MenuItem>
                  </MenuList>
                </Menu>
              ) : (
                <Button
                  as={NextLink}
                  href="/account/login"
                  size="sm"
                  variant="editorial"
                  borderRadius="full"
                  display={{ base: "none", sm: "inline-flex" }}
                  px={4}
                >
                  Sign In
                </Button>
              )}
            </HStack>
          </Flex>
        </Box>

        {/* Page Content Container */}
        <Box
          as="main"
          flex={1}
          w="100%"
          maxW="1360px"
          mx="auto"
          px={{ base: 4, md: 7, xl: 9 }}
          py={{ base: 6, md: 8 }}
        >
          {children}
        </Box>
      </Box>

      {/* Feature-specific WIP Modal triggered by Coming Soon sidebar items */}
      <UnderDevelopmentModal
        isOpen={wipModal.open}
        onClose={() => setWipModal((prev) => ({ ...prev, open: false }))}
        featureName={wipModal.name}
        description={wipModal.description}
      />
    </Box>
  );
}

export default AppShell;
