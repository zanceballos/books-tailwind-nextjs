import React from "react";
import {
  Box,
  Text,
  Image,
  SimpleGrid,
  Flex,
  Badge,
  Button,
  Center,
  VStack,
  Heading,
  HStack,
  Stack,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { sanitizeBookHtml } from "../../../lib/googleBooks";
import { BookQuickActions } from "../../BookUI/BookQuickActions";
import { useReaderStore } from "../../../hooks/useReaderStore";
const FavouriteCard = ({ book, remove }) => {
  const { getShelfForBook, customShelves, getCustomShelfIdsForBook } =
    useReaderStore();
  const volumeInfo = book?.volumeInfo || {};
  const shelf = book?.id ? getShelfForBook(book.id) : null;
  const memberShelfIds = book?.id ? getCustomShelfIdsForBook(book.id) : [];
  const memberShelfNames = memberShelfIds
    .map((id) => customShelves.find((s) => s.id === id)?.name)
    .filter(Boolean);
  const avgRating =
    typeof volumeInfo.averageRating === "number"
      ? volumeInfo.averageRating
      : null;
  const rawDescription =
    volumeInfo.description || "No description available.";
  const thumbnail =
    volumeInfo.imageLinks?.thumbnail?.replace("http:", "https:") ||
    "/default-book.svg";

  const cleanDescription = sanitizeBookHtml(rawDescription);
  return (
    <>
      <>
        <Box
          borderWidth="1px"
          borderRadius="xl"
          bg="white"
          boxShadow="md"
          overflow="hidden"
          p={{ base: 4, md: 6 }}
          mt={2}
          h="100%"
          display={"flex"}
          flexDirection={"column"}
        >
          <Flex direction={{ base: "column", md: "row" }} h="100%" alignItems={{md: "stretch"}} gap={6}>
            <Box
              flexShrink={0}
              mx={{ base: "auto", md: 0 }}
              width={{ base: "180px", md: "200px" }}
              rounded={"lg"}
              pos={"relative"}
              height={{ base: "250px", md: "auto" }}
              _after={{
                transition: "all .3s ease",
                content: '""',
                w: "full",
                h: "full",
                pos: "absolute",
                top: 1,
                left: 0,
                backgroundImage: `url(${thumbnail})`,
                filter: "blur(15px)",
                zIndex: -1,
              }}
              _groupHover={{
                _after: {
                  filter: "blur(20px)",
                },
              }}
            >
              <Image
                src={thumbnail}
                alt={`Cover of ${volumeInfo.title || "Book"}`}
                borderRadius="lg"
                boxShadow="2xl"
                objectFit="cover"
                width="100%"
                height="auto"
                fallbackSrc="/default-book.svg"
              />
            </Box>

            <VStack align="start" spacing={3} flex={1} w="full" h="100%" justifyContent={"space-between"}>
              {/* Title and Author */}
              <Box>
                <Heading size="lg" lineHeight="tight">
                  {volumeInfo.title || "Untitled"}
                </Heading>
                <Text color="gray.600" fontWeight="medium" mt={1}>
                  by {volumeInfo.authors?.[0] || "Unknown"}
                </Text>
              </Box>

              {avgRating !== null && (
                <HStack spacing={1} align="center">
                  <Text color="yellow.400" fontSize="lg">
                    {"★".repeat(Math.round(avgRating))}
                    {"☆".repeat(Math.max(0, 5 - Math.round(avgRating)))}
                  </Text>
                  <Text fontSize="sm" color="gray.500" fontWeight="bold" ml={2}>
                    {avgRating.toFixed(1)}/5
                  </Text>
                </HStack>
              )}

              <HStack spacing={2} flexWrap="wrap">
                <Badge
                  colorScheme="purple"
                  variant="subtle"
                  fontSize="0.7rem"
                  px={3}
                  py={1}
                  borderRadius="full"
                  textTransform="uppercase"
                  letterSpacing="wider"
                >
                  {volumeInfo.categories?.[0]
                    ? volumeInfo.categories[0].split("/")[0]
                    : "Uncategorized"}
                </Badge>
                {shelf && (
                  <Badge
                    colorScheme="pink"
                    variant="outline"
                    fontSize="0.65rem"
                    px={2.5}
                    py={0.5}
                    borderRadius="full"
                  >
                    {shelf === "reading"
                      ? "Reading"
                      : shelf === "finished"
                      ? "Finished"
                      : "Want to Read"}
                  </Badge>
                )}
                {memberShelfNames.map((name) => (
                  <Badge
                    key={name}
                    colorScheme="purple"
                    variant="outline"
                    fontSize="0.65rem"
                    px={2.5}
                    py={0.5}
                    borderRadius="full"
                  >
                    {name}
                  </Badge>
                ))}
              </HStack>

              <Text
                fontSize="sm"
                color="gray.700"
                noOfLines={{ base: 3, md: 4 }}
              >
                {cleanDescription}
              </Text>

              {/* Buttons located at the bottom */}
              <Flex
                direction="row"
                align="center"
                justify="space-between"
                w="full"
                pt={0}
                mt="auto"
                gap={2}
                flexWrap="wrap"
              >
                {(() => {
                  const rawId = typeof book?.id === "string" ? book.id.trim() : "";
                  const detailHref =
                    rawId &&
                    !["undefined", "null", "nan"].includes(rawId.toLowerCase())
                      ? `/books/details/${encodeURIComponent(rawId)}`
                      : null;
                  return (
                    <Button
                      as={detailHref ? NextLink : undefined}
                      href={detailHref || undefined}
                      isDisabled={!detailHref}
                      colorScheme={"gray"}
                      size="sm"
                    >
                      Details
                    </Button>
                  );
                })()}
                <BookQuickActions
                  book={book}
                  alwaysVisible
                  removeLabel="Remove from Favourites"
                  onRemove={() => remove(book.id)}
                />
              </Flex>
            </VStack>
          </Flex>
        </Box>
      </>
    </>
  );
};

export default FavouriteCard;
