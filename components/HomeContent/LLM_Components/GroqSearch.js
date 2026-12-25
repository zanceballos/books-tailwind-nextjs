import React, { useState, useEffect } from "react";
import {
  Box,
  Text,
  Card,
  Flex,
  Input,
  Button,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuOptionGroup,
  MenuItemOption,
  Icon,
  HStack,
  Badge,
} from "@chakra-ui/react";
import { FiCompass } from "react-icons/fi";
import { useRouter } from "next/router";
import { JawaLoader } from "../../JawaLoader";
let cachedRecommendations = null;

const GroqSearch = () => {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState("");
  const [categorySearch, setCategorySearch] = useState([]);
  const [loadingTags, setLoadingTags] = useState(false);

  const handleSearch = () => {
    const trimmed = searchInput.trim();
    if (!trimmed) return;
    router.push(`/jawa-search/${encodeURIComponent(trimmed)}`);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const handleSearchByBadge = (tag) => {
    if (!tag?.label) return;
    router.push(`/jawa-search/${encodeURIComponent(`subject:${tag.label}`)}`);
  };

  //Search on load

  useEffect(() => {
    const handleRecommendedSearch = async () => {
      const CACHE_DURATION = 1000 * 60 * 60; // 1 Hour (in milliseconds)

      if (
        cachedRecommendations &&
        Array.isArray(cachedRecommendations.data) &&
        Date.now() - cachedRecommendations.timestamp < CACHE_DURATION
      ) {
        setCategorySearch(cachedRecommendations.data);
        return;
      }

      try {
        setLoadingTags(true);
        const response = await fetch("/api/GroqSearch/SearchRecommendation", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) return;

        const result = await response.json();
        const keywords = result?.trending_keywords;

        if (Array.isArray(keywords)) {
          cachedRecommendations = { data: keywords, timestamp: Date.now() };
          setCategorySearch(keywords);
        }
      } catch (error) {
        console.error("Error fetching recommended search:", error);
      } finally {
        setLoadingTags(false);
      }
    };
    handleRecommendedSearch();
  }, []);

  return (
    <>
      <Card
        my="4"
        border="1px solid"
        borderColor="whiteAlpha.400"
        borderRadius="md"
        bgGradient="linear(to-br, purple.600, purple.800, blue.800)"
        overflow="hidden"
        position="relative"
      >
        <Box
          position="absolute"
          top="-50%"
          left="-10%"
          w="300px"
          h="300px"
          bg="purple.400"
          filter="blur(70px)"
          opacity="0.4"
          borderRadius="full"
        />
        <Box
          position="absolute"
          bottom="-30%"
          right="-10%"
          w="250px"
          h="250px"
          bg="blue.400"
          filter="blur(60px)"
          opacity="0.3"
          borderRadius="full"
        />
        <Box p="8" textAlign={"center"} alignItems={"center"}>
          <Flex direction="column" align="center" mb={8}>
            <Flex align="center" gap={2} mb={2}>
              <Icon
                as={FiCompass}
                boxSize={{ base: "1.2rem", md: "1.5rem" }}
                color={"white"}
              />
              <Text
                bgGradient="linear(to-r, white, purple.200)"
                bgClip="text"
                fontWeight="extrabold"
                fontSize={{ base: "2xl", md: "4xl" }}
                letterSpacing="tight"
              >
                Jawa Search
              </Text>
            </Flex>
            <Text
              fontSize={{ base: "sm", md: "lg" }}
              color="whiteAlpha.800"
              maxW="xl"
            >
              Uttini! Find books from a universe of knowledge with Jawa AI
            </Text>
          </Flex>

          <Flex
            mt="4"
            justifyContent={"between"}
            alignItems={"center"}
            shadow={"lg"}
            bg="white"
            padding={"4"}
            rounded="full"
            mx={{ lg: "10" }}
          >
            <Box width={"90%"}>
              <Input
                border={"0px"}
                outlineColor=""
                placeholder="What are you looking for?"
                focusBorderColor="transparent"
                bg="transparent"
                color="black"
                fontWeight={"bold"}
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                }}
                onKeyDown={handleKeyDown}
                fontSize={{ base: "0.8rem", md: "1rem", lg: "1.2rem" }}
              />
            </Box>
            <Box
              w="1px"
              h="24px"
              bg="whiteAlpha.300"
              mx={2}
              display={{ base: "none", md: "block" }}
            />

            <Box>
              <Button
                color={"white"}
                rounded="full"
                width={"100%"}
                bgGradient="linear(to-r,purple.400 , #805ad5)"
                onClick={() => handleSearch()}
              >
                Search
              </Button>
            </Box>
          </Flex>
          <Box w={"100%"} mt="10">
            {loadingTags && categorySearch.length === 0 ? (
              <JawaLoader compact tone="dark" />
            ) : (
            <HStack
              spacing={3}
              justify="start"
              
              mt={4}
              overflowX="auto"
              pb="4"
              css={{
                "&::-webkit-scrollbar": { height: "4px" },
                "&::-webkit-scrollbar-thumb": {
                  background: "#00000014",
                  borderRadius: "24px",
                },
              }}
              my="2"
            >
              {categorySearch?.map((tag, index) => (
                <Badge
                  key={tag.label || index}
                  size="lg"
                  variant="subtle"
                  fontSize="0.8rem"
                  p={2}
                  colorScheme={tag.color}
                  borderRadius="full"
                  cursor="pointer"
                  flexShrink={0}
                  whiteSpace="nowrap"
                  _hover={{ transform: "scale(1.05)", opacity: 0.9 }} // Little pop animation
                  onClick={() => handleSearchByBadge(tag)}
                >
                 {tag.emoji} {tag.label}
                </Badge>
              ))}
            </HStack>
            )}
          </Box>
        </Box>
      </Card>
    </>
  );
};

export default GroqSearch;
