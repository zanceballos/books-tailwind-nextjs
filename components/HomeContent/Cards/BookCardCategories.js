import React from "react";
import {
  Box,
  Badge,
  Image,
  Center,
  Button,
  Stack,
  Text,
} from "@chakra-ui/react";
import NextLink from "next/link";
import { BookQuickActions } from "../../BookUI/BookQuickActions";

const BookCardCategories = ({ details }) => {
  const volumeInfo = details?.volumeInfo || {};
  const id = details?.id;
  const rawId = typeof id === "string" ? id.trim() : "";
  const detailHref =
    rawId && !["undefined", "null", "nan"].includes(rawId.toLowerCase())
      ? `/books/details/${encodeURIComponent(rawId)}`
      : null;
  const imageLink = volumeInfo.imageLinks?.thumbnail?.replace("http:", "https:");
  const category = volumeInfo.categories?.[0];
  const author = volumeInfo.authors?.[0];

  return (
    <Box
      role="group"
      position="relative"
      textAlign="center"
      height="400px"
      w="200px"
      borderWidth="1px"
      borderRadius="lg"
      overflow="hidden"
      boxShadow="lg"
      p={2}
      display="flex"
      flexDirection="column"
      bg="white"
    >
      <Box position="absolute" top={2} right={2} zIndex={2}>
        <BookQuickActions book={details} variant="overlay" />
      </Box>
      <Center flex={1} mb={2}>
        <Image
          src={imageLink || "/default-book.svg"}
          fallbackSrc="/default-book.svg"
          alt={volumeInfo?.title || "Book Cover"}
          maxH="220px"
          objectFit="contain"
          rounded="lg"
          shadow={imageLink ? "lg" : "none"}
        />
      </Center>

      <Stack spacing={2} align="center" pb={2}>
        <Badge
          borderRadius="full"
          px="3"
          colorScheme={category ? "red" : "teal"}
        >
          {category || "No Category"}
        </Badge>

        <Text
          fontWeight="semibold"
          as="h4"
          lineHeight="tight"
          noOfLines={1}
          px={2}
        >
          {volumeInfo?.title}
        </Text>

        <Text fontSize="sm" color="gray.600" noOfLines={1}>
          {author || "Unknown Author"}
        </Text>

        <Button
          as={detailHref ? NextLink : undefined}
          href={detailHref || undefined}
          isDisabled={!detailHref}
          width="80%"
          rounded="3xl"
          colorScheme="gray"
          size="sm"
          _hover={{
            textDecoration: "none",
            bg: "gray.300",
          }}
        >
          Details
        </Button>
      </Stack>
    </Box>
  );
};

export default BookCardCategories;
