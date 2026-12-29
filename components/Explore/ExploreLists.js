import React from "react";
import {
  Box,
  Text,
  useColorModeValue,
  Flex,
  Image,
  VStack,
  Badge,
  Icon,
  HStack,
  LinkBox,
} from "@chakra-ui/react";
import { FaChevronRight } from "react-icons/fa";
import NextLink from "next/link";
const ExploreLists = ({ results }) => {
  return (
    <>
      {results && (
        <>
          <Box my="1%">
            <Text fontSize={"2xl"} fontWeight="bold" mb="4">
              Explore More Books
            </Text>

            <VStack spacing={4} align="stretch">
              {results?.slice(10, 20).map((book) => (
                <Box key={book.id} mb="1">
                  <MoreBooks book={book} />
                </Box>
              ))}
            </VStack>
          </Box>
        </>
      )}
    </>
  );
};

const MoreBooks = ({ book }) => {
  // Design Hooks
  const bg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.100", "gray.700");
  const iconBg = useColorModeValue("purple.50", "rgba(128, 90, 213, 0.2)");

  const rawId = typeof book?.id === "string" ? book.id.trim() : "";
  const detailHref =
    rawId && !["undefined", "null", "nan"].includes(rawId.toLowerCase())
      ? `/books/details/${encodeURIComponent(rawId)}`
      : null;

  return (
    <Box>
      <Flex
        align="center"
        gap={3}
        as={detailHref ? NextLink : undefined}
        href={detailHref || undefined}
        bg={bg}
        p={4}
        rounded="xl"
        border="1px solid"
        borderColor={borderColor}
        boxShadow="sm"
        transition="all 0.2s ease"
        _hover={{
          transform: "translateY(-2px)",
          boxShadow: "md",
          borderColor: "purple.200",
        }}
      >
        <Flex
          justify="center"
          align="center"
          h="60px"
          w="50px"
          rounded="md"
          bg={iconBg}
          overflow="hidden"
          flexShrink={0}
          minW="50px"
        >
          <Image
            src={
              book.volumeInfo?.imageLinks?.thumbnail?.replace(
                "http:",
                "https:"
              ) || "/default-book.svg"
            }
            h="100%"
            w="100%"
            objectFit="cover"
            alt={book.volumeInfo?.title || "Book Cover"}
            fallbackSrc="/default-book.svg"
          />
        </Flex>
        <VStack align="start" spacing={1} flex={1} overflow="hidden">
          <Text
            fontWeight="bold"
            fontSize={{ base: "md", sm: "sm", md: "md", lg: "lg" }}
            color={useColorModeValue("gray.800", "white")}
            noOfLines={1}
          >
            {book.volumeInfo?.title || "No Title"}
          </Text>
          <HStack spacing={2} fontSize="xs" color="gray.500">
            <Text>
              {book.volumeInfo?.pageCount
                ? `${book.volumeInfo.pageCount} pages`
                : "Unknown length"}
            </Text>

            <Text display={{ base: "none", md: "block" }}>•</Text>
            <Text display={{ base: "none", md: "block" }}>
              {book.volumeInfo?.publishedDate?.substring(0, 4) || "N/A"}
            </Text>
            <Text display={{ base: "none", md: "block" }}>•</Text>
            {book.volumeInfo?.categories?.[0] && (
              <Badge
                colorScheme="purple"
                variant="subtle"
                fontSize="0.65rem"
                px={2}
                py={1}
                borderRadius="full"
                maxW="150px"
                isTruncated
              >
                {book.volumeInfo.categories[0].split("/")[0]}
              </Badge>
            )}
          </HStack>
        </VStack>

        <Icon as={FaChevronRight} color="gray.400" />
      </Flex>
    </Box>
  );
};

export default ExploreLists;
